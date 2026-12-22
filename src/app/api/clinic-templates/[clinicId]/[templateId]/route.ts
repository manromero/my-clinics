import { readWritableSupabaseSession } from "@/lib/supabase/session";
import { createTemplateServer } from "@/lib/templates/server";
import { TemplateError } from "@/lib/templates/infrastructure";
import { isClinicId, isTemplateId } from "@/lib/identifiers";

export const runtime = "nodejs";

export async function GET(
  _request: Request,
  context: { params: Promise<{ clinicId: string; templateId: string }> },
) {
  const headers = { "Cache-Control": "private, no-store" };
  const { clinicId, templateId } = await context.params;
  if (
    !isClinicId(clinicId) ||
    !isTemplateId(templateId) ||
    templateId !== templateId.toLowerCase()
  )
    return new Response(null, { status: 404, headers });
  const session = await readWritableSupabaseSession();
  if (!session) return new Response(null, { status: 401, headers });
  const templates = createTemplateServer(session.client);
  if (!templates) return new Response(null, { status: 503, headers });
  try {
    return await templates.read(clinicId, templateId);
  } catch (error) {
    const status =
      error instanceof TemplateError && error.code === "42501"
        ? 404
        : error instanceof TemplateError && error.code === "unauthenticated"
          ? 401
          : 503;
    return new Response(null, { status, headers });
  }
}
