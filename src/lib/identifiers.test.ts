// @vitest-environment node
import { expect, expectTypeOf, it } from "vitest";
import {
  isActivityId,
  isClinicId,
  isRevision,
  isTemplateId,
  type ActivityId,
  type ClinicId,
  type Revision,
  type TemplateId,
} from "./identifiers";

it("keeps database keys and revisions exact and distinct", () => {
  expectTypeOf<ClinicId>().not.toExtend<ActivityId>();
  expectTypeOf<Revision>().not.toExtend<ClinicId>();
  expectTypeOf<TemplateId>().not.toExtend<Revision>();
  const uuid = "11111111-1111-4111-8111-000000000001";
  for (const valid of [isActivityId, isClinicId, isRevision]) {
    for (const id of ["1", "9007199254740993", "9223372036854775807"])
      expect(valid(id)).toBe(true);
    for (const id of [
      null,
      1,
      9007199254740992,
      "",
      "-1",
      "0",
      "01",
      "+1",
      "1 ",
      "1.0",
      "1e3",
      "9223372036854775808",
      uuid,
    ])
      expect(valid(id)).toBe(false);
  }
  expect(isTemplateId(uuid)).toBe(true);
  expect(isTemplateId("1")).toBe(false);
  expect(isTemplateId(uuid.slice(1))).toBe(false);
});
