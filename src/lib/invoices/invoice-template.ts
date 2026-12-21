import type { Clinic } from "@/lib/clinics/clinic";
import type { TemplateId } from "@/lib/identifiers";

export type InvoiceClinic = Pick<
  Clinic,
  "id" | "name" | "active" | "revision"
> & {
  templateName: string | null;
  templateId?: TemplateId;
};

export type InvoiceTemplate = Readonly<{
  clinicId: InvoiceClinic["id"];
  clinicName: string;
  templateId: TemplateId;
  revision: InvoiceClinic["revision"];
  dataVersion: string;
  retry: number;
}>;

export async function readInvoiceTemplate(
  { clinicId, templateId }: InvoiceTemplate,
  signal: AbortSignal,
) {
  const response = await fetch(
    `/api/clinic-templates/${clinicId}/${templateId}`,
    { cache: "no-store", signal },
  );
  if (!response.ok) return null;
  return new Uint8Array(await response.arrayBuffer());
}
