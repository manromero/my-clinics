import "server-only";

export type DataFailure = {
  ok: false;
  reason: "malformed" | "denied" | "conflict" | "unavailable";
};

export type DataResult<T> = { ok: true; data: T } | DataFailure;

export const malformed = { ok: false, reason: "malformed" } as const;

export function requestFailure(status: number, code?: string): DataFailure {
  if (status === 401 || status === 403 || code === "42501")
    return { ok: false, reason: "denied" };
  if (
    status === 409 ||
    code === "23505" ||
    code === "23503" ||
    code === "PT409"
  )
    return { ok: false, reason: "conflict" };
  // PostgREST also reports a non-JSON success body through its error field.
  if (status >= 200 && status < 300) return malformed;
  return { ok: false, reason: "unavailable" };
}

// Use a fixed operation label only. Even exception messages can contain records.
export function unexpectedFailure(operation: string): DataFailure {
  console.error("Unexpected data operation failure", operation);
  return { ok: false, reason: "unavailable" };
}
