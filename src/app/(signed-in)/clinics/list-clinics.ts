import "server-only";

import {
  isClinicId,
  parseClinicPercentage,
  type Clinic,
} from "@/lib/clinics/clinic";
import type { Database } from "@/lib/supabase/database.types";
import { requireSupabaseSession } from "@/lib/supabase/session";

// PostgreSQL casts bigint values to text before transport.
export type ClinicRow = Pick<
  Database["public"]["Tables"]["clinics"]["Row"],
  "name" | "percentage" | "active"
> & {
  id: string;
  template_revision: string;
};
type Client = Awaited<ReturnType<typeof requireSupabaseSession>>["client"];
type TemplateLink = { clinic_id: string; template_id: string };

function mapClinic(row: ClinicRow): Clinic {
  if (
    !isClinicId(row.id) ||
    typeof row.name !== "string" ||
    !row.name.trim() ||
    typeof row.percentage !== "number" ||
    parseClinicPercentage(String(row.percentage)).status !== "valid" ||
    typeof row.active !== "boolean" ||
    !isClinicId(row.template_revision)
  )
    throw new Error("Invalid clinic row");
  return {
    id: row.id,
    name: row.name,
    percentage: row.percentage,
    active: row.active,
    revision: row.template_revision,
    template: undefined,
  };
}

async function readClinics(client: Client) {
  const clinics: Clinic[] = [];
  let cursor: string | undefined;
  for (;;) {
    const query = client
      .from("clinics")
      .select("id::text,name,percentage,active,template_revision::text")
      .order("id")
      .limit(100);
    if (cursor) query.gt("id", cursor);
    const { data, error } = await query.overrideTypes<
      ClinicRow[],
      { merge: false }
    >();
    if (error || !Array.isArray(data))
      throw new Error("Could not read clinics");
    if (!data.length) return clinics;
    for (const row of data) {
      const clinic = mapClinic(row);
      if (cursor && BigInt(clinic.id) <= BigInt(cursor))
        throw new Error("Clinic cursor did not advance");
      clinics.push(clinic);
      cursor = clinic.id;
    }
  }
}

// Bound the URL even for UUID filters. Both metadata keys are unique, so
// each page can exclude exactly the IDs already read, regardless of order.
const metadataBatchSize = 40;

async function readMetadata<Row>(
  ids: string[],
  readPage: (
    ids: string[],
  ) => PromiseLike<{ data: Row[] | null; error: unknown }>,
  key: (row: Row) => string,
) {
  const rows = new Map<string, Row>();
  for (let start = 0; start < ids.length; start += metadataBatchSize) {
    const remaining = new Set(ids.slice(start, start + metadataBatchSize));
    while (remaining.size) {
      const { data, error } = await readPage([...remaining]);
      if (error || !Array.isArray(data))
        throw new Error("Could not read template metadata");
      if (!data.length) break;
      for (const row of data) {
        const id = key(row);
        if (!remaining.delete(id))
          throw new Error("Unexpected or repeated metadata key");
        rows.set(id, row);
      }
    }
  }
  return rows;
}

export async function listClinics() {
  const { client } = await requireSupabaseSession();
  try {
    const clinics = await readClinics(client);
    // Embedded joins require non-readable owner columns. Keep both queries
    // on the session client with the existing owner-scoped column grants.
    const links = await readMetadata(
      clinics.map((clinic) => clinic.id),
      (ids) =>
        client
          .from("clinic_templates")
          .select("clinic_id::text,template_id")
          .filter("clinic_id", "in", `(${ids.join(",")})`)
          .order("clinic_id")
          .overrideTypes<TemplateLink[], { merge: false }>(),
      (link) => link.clinic_id,
    );
    const templateIds = Array.from(links.values(), (link) => {
      if (
        typeof link.template_id !== "string" ||
        !/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(link.template_id)
      )
        throw new Error("Invalid template ID");
      return link.template_id;
    });
    const names = await readMetadata(
      templateIds,
      (ids) =>
        client
          .from("template_save_requests")
          .select("id,original_filename")
          .in("id", ids)
          .order("id"),
      (row) => row.id,
    );
    for (const clinic of clinics) {
      const link = links.get(clinic.id);
      if (!link) continue;
      const name = names.get(link.template_id)?.original_filename;
      if (typeof name !== "string" || !name.trim()) return null;
      clinic.template = { id: link.template_id, name };
    }
    return clinics;
  } catch {
    return null;
  }
}
