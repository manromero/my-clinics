import "server-only";

import type { templateDatabase } from "./template-database.ts";
import type { SavedOutcome } from "./template-request.ts";

export function templateRecovery(
  database: ReturnType<typeof templateDatabase>,
  remove: (requestId: string) => Promise<void>,
) {
  async function cleanup(requestId: string, retiredFrom?: string) {
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        await database.claimCleanup(requestId, retiredFrom);
        await remove(requestId);
        return true;
      } catch {
        // Retry only the affected request, renewing the guard each time.
      }
    }
    return false;
  }
  async function saved(outcome: SavedOutcome) {
    const retired = outcome.retiredTemplateId;
    const cleanupPending =
      retired !== null && !(await cleanup(retired, outcome.clinicId));
    return { ...outcome, cleanupPending };
  }
  async function cancel(requestId: string) {
    const row = await database.cancel(requestId);
    if (row.outcome) {
      const outcome = await saved(row.outcome);
      return {
        state: row.state,
        outcome,
        cleanupPending: outcome.cleanupPending,
      };
    }
    return {
      state: row.state,
      outcome: null,
      cleanupPending: row.mode === "replace" && !(await cleanup(requestId)),
    };
  }
  return { cleanup, saved, cancel };
}
