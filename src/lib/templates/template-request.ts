import "server-only";
import {
  isClinicId,
  isRevision,
  isTemplateId,
  isUuid,
} from "../identifiers.ts";
import { templateByteLimit } from "./pdf-contract.ts";

export type TemplateSaveInput = {
  requestId: string;
  clinicId: string | null;
  revision: string | null;
  name: string;
  percentage: number;
  active: boolean;
  mode: "keep" | "replace" | "remove";
  filename?: string;
  sha256?: string;
  bytes?: number;
};

export class TemplateError extends Error {
  code: string;
  constructor(code: string) {
    super("Template operation failed");
    this.code = code;
  }
}

export function requireResponse(valid: unknown): asserts valid {
  if (!valid) throw new TemplateError("invalid-response");
}

function object(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === "object" && !Array.isArray(value);
}

function timestamp(value: unknown) {
  requireResponse(
    typeof value === "string" && Number.isFinite(Date.parse(value)),
  );
  return Date.parse(value);
}

type RequestKey = { ownerId: string; requestId: string };
type Target = Pick<
  TemplateSaveInput,
  "requestId" | "mode" | "clinicId" | "revision"
>;

export function savedOutcome(value: unknown, target: Target) {
  requireResponse(object(value));
  const { clinicId, revision, templateId, retiredTemplateId } = value;
  requireResponse(
    isClinicId(clinicId) &&
      isRevision(revision) &&
      (target.clinicId === null || clinicId === target.clinicId) &&
      BigInt(revision) === BigInt(target.revision ?? "0") + BigInt(1),
  );
  requireResponse(templateId === null || isTemplateId(templateId));
  requireResponse(
    retiredTemplateId === null ||
      (isTemplateId(retiredTemplateId) &&
        retiredTemplateId !== templateId &&
        retiredTemplateId !== target.requestId &&
        target.clinicId !== null),
  );
  switch (target.mode) {
    case "replace":
      requireResponse(templateId === target.requestId);
      break;
    case "remove":
      requireResponse(templateId === null);
      break;
    case "keep":
      requireResponse(
        retiredTemplateId === null &&
          templateId !== target.requestId &&
          (target.clinicId !== null || templateId === null),
      );
  }
  return { clinicId, revision, templateId, retiredTemplateId };
}

export type SavedOutcome = ReturnType<typeof savedOutcome>;

function expectedFile(row: Record<string, unknown>, replace: boolean) {
  const { expected_sha256: sha256, expected_bytes: bytes } = row;
  if (!replace) {
    requireResponse(sha256 === null && bytes === null);
    return null;
  }
  requireResponse(
    typeof sha256 === "string" &&
      /^[a-f0-9]{64}$/.test(sha256) &&
      typeof bytes === "number" &&
      Number.isInteger(bytes) &&
      bytes > 0 &&
      bytes <= templateByteLimit,
  );
  return { sha256, bytes };
}

// Only a cancelled upload may have either unvalidated or validated bytes.
// Retired objects still carry their original successful receipt.
export function templateRequest(value: unknown, key: RequestKey) {
  requireResponse(
    object(value) &&
      value.id === key.requestId &&
      value.owner_id === key.ownerId,
  );
  const { mode, state, payload } = value;
  requireResponse(
    object(payload) &&
      (mode === "replace" || mode === "keep" || mode === "remove") &&
      mode === payload.mode,
  );
  const { clinic: clinicId, revision } = payload;
  requireResponse(
    (clinicId === null && revision === null) ||
      (isClinicId(clinicId) && isRevision(revision)),
  );
  const target: Target = { requestId: key.requestId, mode, clinicId, revision };
  const file = expectedFile(value, mode === "replace");
  requireResponse(
    payload.sha256 === (file?.sha256 ?? null) &&
      payload.bytes === (file?.bytes ?? null),
  );
  const committed = state === "saved" || state === "retired";
  requireResponse(
    state === "ready" ||
      state === "cancelled" ||
      state === "saved" ||
      (file &&
        (state === "pending" || state === "validating" || state === "retired")),
  );
  if (
    file &&
    (committed ||
      state === "ready" ||
      (state === "cancelled" && value.sha256 !== null))
  ) {
    requireResponse(
      value.sha256 === file.sha256 &&
        value.byte_count === file.bytes &&
        typeof value.validator_version === "string" &&
        !!value.validator_version,
    );
  } else {
    requireResponse(
      value.sha256 === null &&
        value.byte_count === null &&
        value.validator_version === null,
    );
  }
  let lease = null;
  if (state === "validating") {
    requireResponse(isUuid(value.lease_id));
    lease = { id: value.lease_id, until: timestamp(value.lease_until) };
  } else requireResponse(value.lease_id === null && value.lease_until === null);
  const outcome = committed ? savedOutcome(value.outcome, target) : null;
  if (!committed) requireResponse(value.outcome === null);
  return {
    ...target,
    state,
    file,
    lease,
    outcome,
    expiresAt: timestamp(value.expires_at),
  };
}
