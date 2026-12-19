import "server-only";

import { isClinicId, isRevision, isTemplateId } from "@/lib/identifiers";
import { percentageBasisPoints } from "@/lib/money";
import {
  type DataResult,
  malformed,
  requestFailure,
  unexpectedFailure,
} from "@/lib/supabase/data-result";
import { requireSupabaseSession } from "@/lib/supabase/session";
import type { Clinic } from "./clinic";

type Client = Awaited<ReturnType<typeof requireSupabaseSession>>["client"];

function isRecord(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === "object" && !Array.isArray(value);
}

function mapClinic(row: unknown): Clinic | null {
  if (
    !isRecord(row) ||
    !isClinicId(row.id) ||
    typeof row.name !== "string" ||
    !row.name.trim() ||
    typeof row.active !== "boolean" ||
    !isRevision(row.template_revision)
  )
    return null;
  let percentage: number;
  try {
    percentage = percentageBasisPoints(row.percentage);
  } catch {
    return null;
  }
  return {
    id: row.id,
    name: row.name,
    percentageBasisPoints: percentage,
    active: row.active,
    revision: row.template_revision,
  };
}

async function readClinics(client: Client): Promise<DataResult<Clinic[]>> {
  const clinics: Clinic[] = [];
  let cursor: string | undefined;
  for (;;) {
    const query = client
      .from("clinics")
      .select("id::text,name,percentage::text,active,template_revision::text")
      .order("id")
      .limit(100);
    if (cursor) query.gt("id", cursor);
    const { data, error, status } = await query;
    if (error) return requestFailure(status, error.code);
    if (!Array.isArray(data)) return malformed;
    if (!data.length) return { ok: true, data: clinics };
    for (const row of data) {
      const clinic = mapClinic(row);
      if (!clinic || (cursor && BigInt(clinic.id) <= BigInt(cursor)))
        return malformed;
      clinics.push(clinic);
      cursor = clinic.id;
    }
  }
}

// Bound the URL even for UUID filters. Each page must consume unique keys
// from its batch, regardless of the service's response cap.
const metadataBatchSize = 40;

async function readMetadata<T>(
  ids: string[],
  readPage: (ids: string[]) => PromiseLike<{
    data: unknown;
    error: { code: string } | null;
    status: number;
  }>,
  decode: (row: Record<string, unknown>) => [string, T] | null,
): Promise<DataResult<Map<string, T>>> {
  const rows = new Map<string, T>();
  for (let start = 0; start < ids.length; start += metadataBatchSize) {
    const remaining = new Set(ids.slice(start, start + metadataBatchSize));
    while (remaining.size) {
      const { data, error, status } = await readPage([...remaining]);
      if (error) return requestFailure(status, error.code);
      if (!Array.isArray(data)) return malformed;
      if (!data.length) break;
      for (const row of data) {
        const entry = isRecord(row) && decode(row);
        if (!entry || !remaining.delete(entry[0])) return malformed;
        rows.set(...entry);
      }
    }
  }
  return { ok: true, data: rows };
}

export async function listClinics(): Promise<DataResult<Clinic[]>> {
  const { client } = await requireSupabaseSession();
  try {
    const clinics = await readClinics(client);
    if (!clinics.ok) return clinics;
    // Embedded joins require non-readable owner columns. Keep both queries
    // on the session client with the existing owner-scoped column grants.
    const links = await readMetadata(
      clinics.data.map((clinic) => clinic.id),
      (ids) =>
        client
          .from("clinic_templates")
          .select("clinic_id::text,template_id")
          .filter("clinic_id", "in", `(${ids.join(",")})`)
          .order("clinic_id"),
      (row) =>
        isClinicId(row.clinic_id) && isTemplateId(row.template_id)
          ? [row.clinic_id, row.template_id]
          : null,
    );
    if (!links.ok) return links;
    const names = await readMetadata(
      [...links.data.values()],
      (ids) =>
        client
          .from("template_save_requests")
          .select("id,original_filename")
          .in("id", ids)
          .order("id"),
      (row) =>
        isTemplateId(row.id) &&
        typeof row.original_filename === "string" &&
        row.original_filename.trim()
          ? [row.id, row.original_filename]
          : null,
    );
    if (!names.ok) return names;
    for (const clinic of clinics.data) {
      const templateId = links.data.get(clinic.id);
      if (!templateId) continue;
      const name = names.data.get(templateId);
      if (!name) return malformed;
      clinic.template = { id: templateId, name };
    }
    return clinics;
  } catch {
    return unexpectedFailure("listClinics");
  }
}
