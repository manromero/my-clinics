// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";
import { templateInfrastructure, boundedTemplateBytes } from "./infrastructure";

vi.mock("server-only", () => ({}));
const parser = vi.hoisted(() => vi.fn());
vi.mock("./pdf-validation", () => ({ validateTemplatePdf: parser }));

const ownerId = "00000000-0000-4000-8000-000000000001";
const requestId = "00000000-0000-4000-8000-000000000002";
const previous = "00000000-0000-4000-8000-000000000003";
const lease = "00000000-0000-4000-8000-000000000004";
const file = { sha256: "a".repeat(64), bytes: 3 };
const input = {
  requestId,
  clinicId: "9007199254740993",
  revision: "9007199254740994",
  mode: "replace",
  name: "Test",
  active: true,
  percentage: 25,
  ...file,
} as const;
const receipt = {
  clinicId: input.clinicId,
  revision: "9007199254740995",
  templateId: requestId,
  retiredTemplateId: previous,
};
const path = ownerId + "/" + requestId + ".pdf";
const secret = "private-test-credential";
const future = () => new Date(Date.now() + 60_000).toISOString();
const expired = "2020-01-01T00:00:00Z";
function row(state: string, id = requestId, mode = "replace") {
  const uploaded = mode === "replace",
    validated = uploaded && ["ready", "saved", "retired"].includes(state);
  const sha256 = uploaded ? file.sha256 : null,
    bytes = uploaded ? file.bytes : null;
  return {
    id,
    owner_id: ownerId,
    state,
    mode,
    payload: {
      mode,
      clinic: input.clinicId,
      revision: input.revision,
      sha256,
      bytes,
    },
    expires_at: future(),
    expected_sha256: sha256,
    expected_bytes: bytes,
    sha256: validated ? sha256 : null,
    byte_count: validated ? bytes : null,
    validator_version: validated ? "test" : null,
    lease_id: state === "validating" ? lease : null,
    lease_until: state === "validating" ? future() : null,
    outcome: ["saved", "retired"].includes(state)
      ? {
          ...receipt,
          templateId: id,
          retiredTemplateId: id === previous ? null : previous,
        }
      : null,
  };
}
function token(claims = {}) {
  return (
    "header." +
    Buffer.from(
      JSON.stringify({
        url: "clinic-templates/" + path,
        upsert: false,
        exp: Math.floor(Date.now() / 1000) + 3600,
        ...claims,
      }),
    ).toString("base64url") +
    ".signature"
  );
}
function fixture() {
  const replies: Record<string, unknown> = {
    begin_template_save: row("pending"),
    template_request: row("ready"),
    claim_template_validation: row("validating"),
    finish_template_validation: row("ready"),
    cancel_template_save: row("cancelled"),
    commit_template_save: receipt,
    read_clinic_template: row("saved"),
  };
  const errors: Record<string, string> = {};
  const events: string[] = [];
  const rpc = vi.fn((name: string, args: { p_id: string }) => ({
    abortSignal: async (signal: AbortSignal) => {
      events.push(name);
      expect(signal).toBeInstanceOf(AbortSignal);
      const data =
        replies[name] ??
        (args.p_id === previous ? row("retired", previous) : row("cancelled"));
      return {
        data,
        error: errors[name] ? { code: errors[name], message: secret } : null,
      };
    },
  }));
  const fetcher = vi.fn<typeof fetch>(async (_, init) => {
    events.push(init?.method ?? "GET");
    return init?.method
      ? Response.json([])
      : new Response(new Uint8Array([1, 2, 3]));
  });
  vi.stubGlobal("fetch", fetcher);
  const getUser = vi.fn(async () => ({
    data: { user: { id: ownerId } },
    error: null,
  }));
  const sign = vi.fn(async () => ({ data: { token: token() }, error: null }));
  const templates = templateInfrastructure(
    { auth: { getUser } } as never,
    {
      rpc,
      storage: { from: () => ({ createSignedUploadUrl: sign }) },
    } as never,
    "https://example.test",
    secret,
  );
  parser.mockResolvedValue({ valid: true, validator: "test", ...file });
  const deleted = () =>
    fetcher.mock.calls.flatMap(([, init]) =>
      init?.method === "DELETE" ? JSON.parse(String(init.body)).prefixes : [],
    );
  return {
    templates,
    events,
    errors,
    replies,
    getUser,
    rpc,
    sign,
    fetcher,
    deleted,
  };
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

describe("template authorization and private reads", () => {
  it("verifies the owner on every operation and never forwards upstream headers", async () => {
    const f = fixture();
    f.fetcher.mockResolvedValueOnce(
      new Response("pdf", { headers: { apikey: secret } }),
    );
    const response = await f.templates.read(input.clinicId, requestId);
    expect(await response.text()).toBe("pdf");
    expect(response.headers.get("cache-control")).toBe("private, no-store");
    expect(response.headers.get("x-template-sha256")).toBe(file.sha256);
    expect(response.headers.has("apikey")).toBe(false);
    expect(f.fetcher).toHaveBeenCalledWith(
      expect.stringContaining(path),
      expect.objectContaining({
        cache: "no-store",
        redirect: "error",
        signal: expect.any(AbortSignal),
      }),
    );
    f.getUser.mockResolvedValueOnce({
      data: { user: { id: previous } },
      error: null,
    });
    await expect(
      f.templates.read(input.clinicId, requestId),
    ).rejects.toMatchObject({ code: "invalid-response" });
    f.getUser.mockResolvedValueOnce({
      data: { user: null },
      error: null,
    } as never);
    await expect(f.templates.cleanupAffected(requestId)).rejects.toMatchObject({
      code: "unauthenticated",
    });
    expect(f.fetcher).toHaveBeenCalledTimes(1);
    expect(f.rpc).toHaveBeenCalledTimes(2);
  });
  it.each([
    row("retired"),
    row("saved", previous),
    { ...row("saved"), byte_count: 2 },
    { ...row("saved"), sha256: "b".repeat(64) },
    { ...row("saved"), outcome: { ...receipt, templateId: previous } },
  ])("rejects stale or inconsistent associations %#", async (reply) => {
    const f = fixture();
    f.replies.read_clinic_template = reply;
    await expect(
      f.templates.read(input.clinicId, requestId),
    ).rejects.toMatchObject({ code: "invalid-response" });
    expect(f.fetcher).not.toHaveBeenCalled();
  });
  it("refuses a response for another clinic", async () => {
    const f = fixture();
    await expect(f.templates.read("1", requestId)).rejects.toMatchObject({
      code: "invalid-response",
    });
    expect(f.fetcher).not.toHaveBeenCalled();
  });
  it("bounds both declared lengths and chunked data", async () => {
    for (const response of [
      new Response("pdf", { headers: { "content-length": "10000001" } }),
      new Response(new Uint8Array(10000001)),
    ]) {
      await expect(boundedTemplateBytes(response)).rejects.toMatchObject({
        code: "too-large",
      });
    }
    const f = fixture();
    f.fetcher.mockResolvedValueOnce(new Response("four"));
    const stream = await f.templates.read(input.clinicId, requestId);
    await expect(stream.arrayBuffer()).rejects.toMatchObject({
      code: "identity-mismatch",
    });
  });
});

describe("immutable upload and validation", () => {
  it("issues only a no-overwrite file capability and validates that object with the claimed lease", async () => {
    const f = fixture();
    const reservation = await f.templates.begin(input);
    expect(reservation.uploadPath).toBe(path);
    expect(reservation.uploadGrant?.transport).toBe("signed-standard");
    expect(JSON.stringify(reservation)).not.toContain(secret);
    expect(f.sign).toHaveBeenCalledWith(path, { upsert: false });
    await f.templates.validate(requestId);
    expect(parser).toHaveBeenCalledWith(new Uint8Array([1, 2, 3]));
    expect(f.fetcher).toHaveBeenCalledTimes(1);
    expect(f.rpc).toHaveBeenLastCalledWith("finish_template_validation", {
      p_id: requestId,
      p_owner: ownerId,
      p_lease: lease,
      p_sha256: file.sha256,
      p_bytes: 3,
      p_validator: "test",
    });
  });
  it.each([
    secret,
    token({ role: "service_role" }),
    token({ url: "other" }),
    token({ upsert: true }),
    token({ exp: 1 }),
    "malformed",
  ])("withholds invalid grants and sensitive diagnostics %#", async (value) => {
    const f = fixture();
    f.sign.mockResolvedValue({ data: { token: value }, error: null });
    await expect(f.templates.begin(input)).rejects.toMatchObject({
      code: "upload-capability",
      message: "Template operation failed",
    });
  });
  it("rejects expired reservations before signing and after signing", async () => {
    const f = fixture();
    f.replies.begin_template_save = { ...row("pending"), expires_at: expired };
    await expect(f.templates.begin(input)).rejects.toMatchObject({
      code: "55000",
    });
    expect(f.sign).not.toHaveBeenCalled();
    f.replies.begin_template_save = row("pending");
    const clock = vi.spyOn(Date, "now");
    f.sign.mockImplementationOnce(async () => {
      clock.mockReturnValue(Date.parse(future()) + 1);
      return { data: { token: token() }, error: null };
    });
    try {
      await expect(f.templates.begin(input)).rejects.toMatchObject({
        code: "55000",
      });
    } finally {
      clock.mockRestore();
    }
  });
  it.each([{ bytes: 4 }, { sha256: "b".repeat(64) }])(
    "cancels mismatched file identity %# before publication",
    async (change) => {
      const f = fixture();
      parser.mockResolvedValue({ valid: true, ...file, ...change });
      await expect(f.templates.validate(requestId)).rejects.toMatchObject({
        code: "identity-mismatch",
      });
      expect(f.events).not.toContain("finish_template_validation");
      expect(f.deleted()).toEqual([path]);
    },
  );
  it("cancels invalid PDFs before deletion", async () => {
    const f = fixture();
    parser.mockResolvedValue({ valid: false, reason: "missing-fields" });
    expect(await f.templates.validate(requestId)).toEqual({
      valid: false,
      reason: "missing-fields",
      cleanupPending: false,
    });
    expect(f.events.slice(2)).toEqual([
      "cancel_template_save",
      "claim_template_cleanup",
      "DELETE",
      "POST",
    ]);
  });
  it("cannot validate a missing upload", async () => {
    const f = fixture();
    f.fetcher.mockResolvedValueOnce(new Response(null, { status: 404 }));
    await expect(f.templates.validate(requestId)).rejects.toMatchObject({
      code: "storage-read",
    });
    expect(parser).not.toHaveBeenCalled();
    expect(f.events).not.toContain("finish_template_validation");
  });
  it.each([
    { lease_id: null },
    { lease_until: expired },
    { state: "pending" },
    { state: "unknown" },
  ])("rejects invalid validation leases %#", async (change) => {
    const f = fixture();
    f.replies.claim_template_validation = { ...row("validating"), ...change };
    await expect(f.templates.validate(requestId)).rejects.toThrow();
    expect(f.fetcher).not.toHaveBeenCalled();
  });
  it("does not claim success after a lost lease or invalid finish", async () => {
    const f = fixture();
    f.errors.finish_template_validation = "55000";
    await expect(f.templates.validate(requestId)).rejects.toMatchObject({
      code: "55000",
    });
    delete f.errors.finish_template_validation;
    f.replies.finish_template_validation = row("pending");
    await expect(f.templates.validate(requestId)).rejects.toMatchObject({
      code: "invalid-response",
    });
    expect(f.deleted()).toEqual([]);
  });
});

describe("template lifecycle recovery", () => {
  it.each(["replace", "remove"])(
    "retries only the retired object after %s, including a late cancellation",
    async (mode) => {
      const f = fixture();
      f.replies.template_request = row("ready", requestId, mode);
      const outcome = {
        ...receipt,
        templateId: mode === "replace" ? requestId : null,
      };
      f.replies.commit_template_save = outcome;
      f.fetcher
        .mockResolvedValueOnce(new Response(null, { status: 503 }))
        .mockResolvedValueOnce(new Response(null, { status: 503 }));
      expect(await f.templates.commit(requestId)).toEqual({
        ...outcome,
        cleanupPending: true,
      });
      const saved = { ...row("saved", requestId, mode), outcome };
      f.replies.template_request = saved;
      f.replies.cancel_template_save = saved;
      expect(await f.templates.commit(requestId)).toEqual({
        ...outcome,
        cleanupPending: false,
      });
      expect(await f.templates.cancel(requestId)).toEqual({
        state: "saved",
        outcome: { ...outcome, cleanupPending: false },
        cleanupPending: false,
      });
      expect(f.events.filter((e) => e === "commit_template_save")).toHaveLength(
        1,
      );
      expect(f.deleted()).toEqual(
        Array(4).fill(ownerId + "/" + previous + ".pdf"),
      );
    },
  );
  it("preserves the winning association on conflict", async () => {
    const f = fixture();
    f.errors.commit_template_save = "PT409";
    await expect(f.templates.commit(requestId)).rejects.toMatchObject({
      code: "PT409",
    });
    expect(f.deleted()).toEqual([path]);
  });
  it("recovers an uncertain commit even after retirement without exposing extra fields", async () => {
    const f = fixture();
    f.errors.commit_template_save = secret;
    await expect(f.templates.commit(requestId)).rejects.toMatchObject({
      code: "rpc-unavailable",
    });
    expect(f.events).toEqual(["template_request", "commit_template_save"]);
    f.replies.template_request = {
      ...row("retired"),
      outcome: { ...receipt, extra: secret },
    };
    expect(await f.templates.outcome(requestId)).toEqual({
      ...receipt,
      cleanupPending: false,
    });
    expect(f.deleted()).toEqual([ownerId + "/" + previous + ".pdf"]);
  });
  it.each([
    { revision: "9007199254740996" },
    { clinicId: "1" },
    { templateId: null },
    { retiredTemplateId: requestId },
    { revision: 2 },
  ])("rejects inconsistent receipts before cleanup %#", async (change) => {
    const f = fixture();
    f.replies.commit_template_save = { ...receipt, ...change };
    await expect(f.templates.commit(requestId)).rejects.toMatchObject({
      code: "invalid-response",
    });
    expect(f.fetcher).not.toHaveBeenCalled();
  });
  it.each([
    row("saved"),
    row("ready"),
    row("cancelled", previous),
    { ...row("cancelled"), owner_id: previous },
    row("cancelled", requestId, "keep"),
  ])("never deletes an unguarded object %#", async (reply) => {
    const f = fixture();
    f.replies.claim_template_cleanup = reply;
    expect(await f.templates.cleanupAffected(requestId)).toBe(false);
    expect(f.fetcher).not.toHaveBeenCalled();
  });
  it("leaves cancel retryable through deletion failure and skips cleanup for a plain edit", async () => {
    const f = fixture();
    f.fetcher
      .mockResolvedValueOnce(new Response(null, { status: 503 }))
      .mockResolvedValueOnce(new Response(null, { status: 503 }));
    expect((await f.templates.cancel(requestId)).cleanupPending).toBe(true);
    expect((await f.templates.cancel(requestId)).cleanupPending).toBe(false);
    f.replies.cancel_template_save = row("cancelled", requestId, "keep");
    expect((await f.templates.cancel(requestId)).cleanupPending).toBe(false);
    expect(f.deleted()).toEqual([path, path, path]);
  });
});
