import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "../supabase/database.types";
import { isTemplateId, isUuid } from "../identifiers.ts";
import { validateTemplatePdf } from "./pdf-validation.ts";
import { templateDatabase } from "./template-database.ts";
import { templateRecovery } from "./template-recovery.ts";
import { TemplateError, type TemplateSaveInput } from "./template-request.ts";
import { templateStorage } from "./template-storage.ts";

export { TemplateError, type TemplateSaveInput } from "./template-request.ts";
export {
  templateBucket,
  templateBucketOptions,
  boundedTemplateBytes,
} from "./template-storage.ts";

type Client = SupabaseClient<Database>;
export function templateInfrastructure(
  auth: Client,
  admin: Client,
  projectUrl: string,
  secret: string,
) {
  const storage = templateStorage(admin, projectUrl, secret);

  // Never carry an owner or a validation result between public operations.
  async function authorize(requestId: string) {
    const { data, error } = await auth.auth.getUser();
    if (error || !isUuid(data.user?.id))
      throw new TemplateError("unauthenticated");
    if (!isTemplateId(requestId)) throw new TemplateError("22023");
    const ownerId = data.user.id;
    const path = (id: string) => `${ownerId}/${id}.pdf`;
    const db = templateDatabase(admin, ownerId);
    const recovery = templateRecovery(db, (id) => storage.remove(path(id)));
    return { db, recovery, path: path(requestId) };
  }

  return {
    async cleanupAffected(requestId: string) {
      const { recovery } = await authorize(requestId);
      return recovery.cleanup(requestId);
    },
    async begin(input: TemplateSaveInput) {
      const { db, path } = await authorize(input.requestId);
      const row = await db.begin(input);
      return {
        requestId: row.requestId,
        state: row.state,
        outcome: row.outcome,
        uploadPath: row.file ? path : null,
        uploadGrant:
          row.state === "pending"
            ? await storage.grant(path, row.expiresAt)
            : null,
      };
    },
    async outcome(requestId: string) {
      const { db, recovery } = await authorize(requestId);
      const { outcome } = await db.lookup(requestId);
      return outcome && recovery.saved(outcome);
    },
    async cancel(requestId: string) {
      const { recovery } = await authorize(requestId);
      return recovery.cancel(requestId);
    },
    async validate(requestId: string) {
      const { db, recovery, path } = await authorize(requestId);
      const claim = await db.claim(requestId);
      if (!claim) return;
      const validated = await validateTemplatePdf(await storage.bytes(path));
      if (!validated.valid) {
        const { cleanupPending } = await recovery.cancel(requestId);
        return { ...validated, cleanupPending };
      }
      if (
        validated.sha256 !== claim.file.sha256 ||
        validated.bytes !== claim.file.bytes
      ) {
        await recovery.cancel(requestId);
        throw new TemplateError("identity-mismatch");
      }
      await db.finish(requestId, claim.leaseId, validated);
      return validated;
    },
    async commit(requestId: string) {
      const { db, recovery } = await authorize(requestId);
      try {
        return recovery.saved(await db.commit(requestId));
      } catch (error) {
        // Unknown transport outcomes must remain retryable under the same ID.
        if (
          error instanceof TemplateError &&
          ["PT409", "23505"].includes(error.code)
        ) {
          await recovery.cancel(requestId).catch(() => null);
        }
        throw error;
      }
    },
    async read(clinicId: string, requestId: string) {
      const { db, path } = await authorize(requestId);
      const file = await db.current(clinicId, requestId);
      return storage.read(path, requestId, file);
    },
  };
}
