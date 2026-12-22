import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "../supabase/database.types";
import { isClinicId, isTemplateId } from "../identifiers.ts";
import type { PdfValidation } from "./pdf-contract.ts";
import {
  TemplateError,
  requireResponse,
  savedOutcome,
  templateRequest,
  type TemplateSaveInput,
} from "./template-request.ts";

type Client = SupabaseClient<Database>;
type Query = {
  abortSignal(signal: AbortSignal): PromiseLike<{
    data: unknown;
    error: { code: string } | null;
  }>;
};
type BeginArgs = Database["public"]["Functions"]["begin_template_save"]["Args"];
type Nullable =
  "p_clinic" | "p_revision" | "p_filename" | "p_bytes" | "p_sha256";
type Reservation = Omit<BeginArgs, Nullable> & {
  [K in Nullable]: BeginArgs[K] | null;
};

async function result(query: Query, timeout = 30000): Promise<unknown> {
  const { data, error } = await query.abortSignal(AbortSignal.timeout(timeout));
  if (error) {
    // Keep only recognized SQL states. SDK errors can include the response body.
    throw new TemplateError(
      ["42501", "23505", "PT409", "22023", "55000", "55P03", "54000"].includes(
        error.code,
      )
        ? error.code
        : "rpc-unavailable",
    );
  }
  return data;
}

export function templateDatabase(admin: Client, ownerId: string) {
  function args(requestId: string) {
    if (!isTemplateId(requestId)) throw new TemplateError("22023");
    return { p_id: requestId, p_owner: ownerId };
  }
  async function request(requestId: string, query: Query, timeout?: number) {
    return templateRequest(await result(query, timeout), {
      ownerId,
      requestId,
    });
  }
  function lookup(requestId: string) {
    return request(requestId, admin.rpc("template_request", args(requestId)));
  }
  return {
    lookup,
    async begin(input: TemplateSaveInput) {
      const reservation: Reservation = {
        ...args(input.requestId),
        p_clinic: input.clinicId,
        p_revision: input.revision,
        p_name: input.name,
        p_percentage: input.percentage,
        p_active: input.active,
        p_mode: input.mode,
        p_filename: input.filename ?? null,
        p_sha256: input.sha256 ?? null,
        p_bytes: input.bytes ?? null,
      };
      // SQL permits null for new clinics and omitted file metadata. Generated Args do not.
      const row = await request(
        input.requestId,
        admin.rpc("begin_template_save", reservation as BeginArgs),
      );
      requireResponse(
        row.mode === input.mode &&
          row.clinicId === input.clinicId &&
          row.revision === input.revision &&
          row.file?.bytes === input.bytes &&
          row.file?.sha256 === input.sha256,
      );
      return row;
    },
    async claim(requestId: string) {
      const row = await request(
        requestId,
        admin.rpc("claim_template_validation", args(requestId)),
      );
      if (row.state === "ready" || row.state === "saved") return null;
      requireResponse(row.lease && row.file);
      if (Math.min(row.lease.until, row.expiresAt) <= Date.now())
        throw new TemplateError("55000");
      return { leaseId: row.lease.id, file: row.file };
    },
    async finish(
      requestId: string,
      leaseId: string,
      validation: Extract<PdfValidation, { valid: true }>,
    ) {
      const row = await request(
        requestId,
        admin.rpc("finish_template_validation", {
          ...args(requestId),
          p_lease: leaseId,
          p_bytes: validation.bytes,
          p_sha256: validation.sha256,
          p_validator: validation.validator,
        }),
      );
      requireResponse(
        row.state === "ready" &&
          row.file?.bytes === validation.bytes &&
          row.file.sha256 === validation.sha256,
      );
    },
    async cancel(requestId: string) {
      const row = await request(
        requestId,
        admin.rpc("cancel_template_save", args(requestId)),
      );
      requireResponse(row.state === "cancelled" || row.outcome);
      return row;
    },
    async commit(requestId: string) {
      // The commit RPC returns only a receipt. Bind it to the immutable reservation.
      const row = await lookup(requestId);
      if (row.outcome) return row.outcome;
      if (row.state !== "ready") throw new TemplateError("55000");
      return savedOutcome(
        await result(admin.rpc("commit_template_save", args(requestId))),
        row,
      );
    },
    async current(clinicId: string, requestId: string) {
      if (!isClinicId(clinicId) || !isTemplateId(requestId))
        throw new TemplateError("42501");
      const row = await request(
        requestId,
        admin.rpc("read_clinic_template", {
          p_owner: ownerId,
          p_clinic: clinicId,
          p_template: requestId,
        }),
      );
      requireResponse(
        row.state === "saved" && row.file && row.outcome?.clinicId === clinicId,
      );
      return row.file;
    },
    async claimCleanup(requestId: string, retiredFrom?: string) {
      const row = await request(
        requestId,
        admin.rpc("claim_template_cleanup", args(requestId)),
        5000,
      );
      requireResponse(
        row.mode === "replace" &&
          (row.state === "cancelled" || row.state === "retired"),
      );
      if (retiredFrom !== undefined)
        requireResponse(
          row.state === "retired" && row.outcome?.clinicId === retiredFrom,
        );
    },
  };
}
