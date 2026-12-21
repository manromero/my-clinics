import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "../supabase/database.types";
import { templateByteLimit } from "./pdf-contract.ts";
import { TemplateError } from "./template-request.ts";

export const templateBucket = "clinic-templates";
export const templateBucketOptions = {
  public: false,
  fileSizeLimit: templateByteLimit,
  allowedMimeTypes: ["application/pdf"],
};

export async function boundedTemplateBytes(
  response: Response,
): Promise<Uint8Array> {
  if (!response.ok || !response.body) throw new TemplateError("storage-read");
  const length = response.headers.get("content-length");
  if (length && Number(length) > templateByteLimit) {
    await response.body.cancel();
    throw new TemplateError("too-large");
  }
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    while (true) {
      const part = await reader.read();
      if (part.done) break;
      size += part.value.byteLength;
      if (size > templateByteLimit) throw new TemplateError("too-large");
      chunks.push(part.value);
    }
  } finally {
    await reader.cancel().catch(() => {});
  }
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const part of chunks) {
    bytes.set(part, offset);
    offset += part.byteLength;
  }
  return bytes;
}

function checkGrant(token: string, path: string) {
  try {
    const claims: unknown = JSON.parse(
      Buffer.from(token.split(".")[1], "base64url").toString(),
    );
    if (
      claims &&
      typeof claims === "object" &&
      "url" in claims &&
      claims.url === templateBucket + "/" + path &&
      "upsert" in claims &&
      claims.upsert === false &&
      !("role" in claims) &&
      !("sub" in claims) &&
      "exp" in claims &&
      typeof claims.exp === "number" &&
      Number.isSafeInteger(claims.exp) &&
      claims.exp > Date.now() / 1000
    ) {
      return {
        token,
        expiresAt: claims.exp,
        transport: "signed-standard" as const,
      };
    }
  } catch {
    // Never include a malformed capability in a diagnostic.
  }
  throw new TemplateError("upload-capability");
}

export function templateStorage(
  admin: SupabaseClient<Database>,
  projectUrl: string,
  secret: string,
) {
  const url = new URL(projectUrl);
  if (
    url.protocol !== "https:" ||
    url.username ||
    url.password ||
    url.pathname !== "/"
  )
    throw new TemplateError("configuration");

  const headers = { apikey: secret, Authorization: `Bearer ${secret}` };
  async function download(path: string) {
    return fetch(
      `${url.origin}/storage/v1/object/authenticated/${templateBucket}/${path}`,
      {
        headers,
        cache: "no-store",
        redirect: "error",
        signal: AbortSignal.timeout(120000),
      },
    );
  }
  async function remove(path: string) {
    const jsonHeaders = {
      apikey: secret,
      Authorization: `Bearer ${secret}`,
      "Content-Type": "application/json",
    };
    const deleted = await fetch(
      `${url.origin}/storage/v1/object/${templateBucket}`,
      {
        method: "DELETE",
        redirect: "error",
        headers: jsonHeaders,
        body: JSON.stringify({ prefixes: [path] }),
        signal: AbortSignal.timeout(3000),
      },
    );
    if (!deleted.ok) throw new TemplateError("storage-delete");
    const [folder, filename] = path.split("/");
    const listing = await fetch(
      `${url.origin}/storage/v1/object/list/${templateBucket}`,
      {
        method: "POST",
        redirect: "error",
        headers: jsonHeaders,
        body: JSON.stringify({
          prefix: folder + "/",
          search: filename,
          limit: 100,
        }),
        signal: AbortSignal.timeout(3000),
      },
    );
    if (!listing.ok) throw new TemplateError("storage-delete-unconfirmed");
    const objects: unknown = await listing.json();
    if (
      !Array.isArray(objects) ||
      objects.some(
        (item) => typeof item?.name !== "string" || item.name === filename,
      )
    )
      throw new TemplateError("storage-delete-unconfirmed");
  }

  return {
    remove,
    async grant(path: string, expiresAt: number) {
      if (expiresAt <= Date.now()) throw new TemplateError("55000");
      const { data, error } = await admin.storage
        .from(templateBucket)
        .createSignedUploadUrl(path, { upsert: false });
      if (error || !data?.token || data.token === secret)
        throw new TemplateError("upload-capability");
      if (expiresAt <= Date.now()) throw new TemplateError("55000");
      return checkGrant(data.token, path);
    },
    async bytes(path: string) {
      return boundedTemplateBytes(await download(path));
    },
    async read(
      path: string,
      id: string,
      file: { sha256: string; bytes: number },
    ) {
      const upstream = await download(path);
      if (!upstream.ok || !upstream.body)
        throw new TemplateError("storage-read");
      const length = upstream.headers.get("content-length");
      if (length !== null && Number(length) !== file.bytes) {
        await upstream.body.cancel();
        throw new TemplateError("identity-mismatch");
      }
      let remaining = file.bytes;
      const stream = upstream.body.pipeThrough(
        new TransformStream<Uint8Array, Uint8Array>({
          transform(chunk, controller) {
            remaining -= chunk.byteLength;
            if (remaining < 0) throw new TemplateError("identity-mismatch");
            controller.enqueue(chunk);
          },
          flush() {
            if (remaining !== 0) throw new TemplateError("identity-mismatch");
          },
        }),
      );
      return new Response(stream, {
        headers: {
          "Content-Type": "application/pdf",
          "Cache-Control": "private, no-store",
          "X-Template-Id": id,
          "X-Template-SHA256": file.sha256,
          "Content-Length": String(file.bytes),
          "X-Content-Type-Options": "nosniff",
        },
      });
    },
  };
}
