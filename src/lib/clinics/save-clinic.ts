import "server-only";

import { isClinicId, isRevision, isTemplateId } from "@/lib/identifiers";
import { percentageForWrite } from "@/lib/money";
import {
  type DataFailure,
  malformed,
  requestFailure,
  unexpectedFailure,
} from "@/lib/supabase/data-result";
import { requireSupabaseActionSession } from "@/lib/supabase/session";
import { createTemplateServer } from "@/lib/templates/server";
import {
  TemplateError,
  type TemplateSaveInput,
} from "@/lib/templates/infrastructure";
import type { PdfValidation } from "@/lib/templates/pdf-contract";
import { validateClinicFields } from "./clinic";

type Server = NonNullable<ReturnType<typeof createTemplateServer>>;
export type SaveFailure = DataFailure & {
  detail?: "duplicate" | "stale" | "expired" | "session-changed";
  fields?: Extract<
    ReturnType<typeof validateClinicFields>,
    { status: "invalid" }
  >;
  rejection?: Extract<PdfValidation, { valid: false }>;
};

function failure(error: unknown): SaveFailure {
  if (!(error instanceof TemplateError)) return unexpectedFailure("saveClinic");
  switch (error.code) {
    case "PT409":
      return { ok: false, reason: "conflict", detail: "stale" };
    case "23505":
      return { ok: false, reason: "conflict", detail: "duplicate" };
    case "55000":
    case "22023":
    case "identity-mismatch":
      return { ok: false, reason: "conflict", detail: "expired" };
    case "invalid-response":
      return malformed;
    case "unauthenticated":
      return { ok: false, reason: "denied" };
    default:
      return requestFailure(0, error.code);
  }
}

// A draft can outlive a session change between any two steps. The supplied
// owner can only veto a write. The session client authorizes the operation.
async function saveStep<T>(
  ownerId: string,
  requestId: string,
  run: (server: Server) => Promise<T>,
): Promise<T | SaveFailure> {
  const { client, user } = await requireSupabaseActionSession();
  if (user.id !== ownerId)
    return { ok: false, reason: "denied", detail: "session-changed" };
  if (!isTemplateId(requestId)) return malformed;
  try {
    const server = createTemplateServer(client);
    if (!server) return { ok: false, reason: "unavailable" };
    return await run(server);
  } catch (error) {
    return failure(error);
  }
}

export function reserveClinicSave(input: TemplateSaveInput, ownerId: string) {
  return saveStep(ownerId, input?.requestId, async (server) => {
    const fields = validateClinicFields(
      typeof input.name === "string" ? input.name : "",
      typeof input.percentage === "number" ? String(input.percentage) : "",
    );
    if (fields.status === "invalid") return { ...malformed, fields };
    if (
      typeof input.active !== "boolean" ||
      !["keep", "replace", "remove"].includes(input.mode) ||
      (input.clinicId === null
        ? input.revision !== null || !input.active
        : !isClinicId(input.clinicId) || !isRevision(input.revision))
    )
      return malformed;
    const reservation = await server.begin({
      ...input,
      name: fields.name,
      percentage: percentageForWrite(fields.percentageBasisPoints),
    });
    if (reservation.requestId !== input.requestId) return malformed;
    return { ok: true, reservation } as const;
  });
}

function saved(outcome: unknown) {
  if (
    !outcome ||
    typeof outcome !== "object" ||
    !("clinicId" in outcome) ||
    !isClinicId(outcome.clinicId) ||
    !("revision" in outcome) ||
    !isRevision(outcome.revision) ||
    !("templateId" in outcome) ||
    (outcome.templateId !== null && !isTemplateId(outcome.templateId)) ||
    !("cleanupPending" in outcome) ||
    typeof outcome.cleanupPending !== "boolean"
  )
    return malformed;
  return {
    ok: true,
    data: {
      status: "saved",
      cleanupPending: outcome.cleanupPending,
      target: {
        id: outcome.clinicId,
        revision: outcome.revision,
        templateId: outcome.templateId,
      },
    },
  } as const;
}

export function commitClinicSave(requestId: string, ownerId: string) {
  return saveStep(ownerId, requestId, async (server) => {
    const outcome = await server.outcome(requestId);
    if (outcome) return saved(outcome);
    try {
      const validation = await server.validate(requestId);
      if (validation && !validation.valid)
        return { ...malformed, rejection: validation };
    } catch (error) {
      // Retire the validation lease before retrying. A commit, in contrast,
      // may have succeeded even when its reply is lost.
      const cancelled = await server.cancel(requestId);
      if (cancelled.outcome) return saved(cancelled.outcome);
      return { ...failure(error), detail: "expired" } as const;
    }
    return saved(await server.commit(requestId));
  });
}

export function abandonClinicSave(requestId: string, ownerId: string) {
  return saveStep(ownerId, requestId, async (server) => {
    try {
      const result = await server.cancel(requestId);
      if (result.outcome) return saved(result.outcome);
      return {
        ok: true,
        data: { status: "cancelled", cleanupPending: result.cleanupPending },
      } as const;
    } catch (error) {
      // A failed begin may never have created an owner-scoped reservation.
      if (error instanceof TemplateError && error.code === "42501")
        return {
          ok: true,
          data: { status: "cancelled", cleanupPending: false },
        } as const;
      throw error;
    }
  });
}
