import { expect, it } from "vitest";
import { activityPageHref } from "./activity-page-href";

it("keeps the selected scope and omits the first page number", () => {
  const scope = { year: 2026, month: 5, clinicId: "7" };
  expect(activityPageHref(scope, 1)).toBe(
    "/activity?year=2026&month=05&clinic=7",
  );
  expect(activityPageHref(scope, 2)).toBe(
    "/activity?year=2026&month=05&clinic=7&page=2",
  );
});
