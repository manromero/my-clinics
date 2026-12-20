// @vitest-environment node
import { expect, it } from "vitest";
import { clinicId, revision, savedTemplateId } from "@/testing/identifiers";
import {
  afterCleanup,
  committedSave,
  saveNotice,
  settleAction,
  startAction,
  type UncertainSave,
} from "./clinic-save-state";

const file = new File(["bytes"], "clinic.pdf");
const attempt: UncertainSave = {
  phase: "finish",
  id: "request",
  submitted: {
    name: "Centro",
    active: true,
    percentageBasisPoints: 2500,
    intent: { kind: "replace", file },
  },
};
const receipt = {
  target: {
    id: clinicId("1"),
    revision: revision("1"),
    templateId: savedTemplateId,
  },
  cleanupPending: true,
};

function fields(name = "Centro") {
  const data = new FormData();
  data.set("name", name);
  data.set("percentage", "25,00");
  return data;
}

it("blocks double activation through failure, retry and completion", () => {
  const pending = startAction({ phase: "editing" }, "save")!;
  expect(pending.phase).toBe("saving");
  expect(startAction(pending, "save")).toBeNull();
  expect(startAction(pending, "cancel")).toBeNull();
  const failed = settleAction({
    status: "failed",
    message: "Error de conexión.",
  });
  expect(failed).toMatchObject({
    phase: "editing",
    error: { message: "Error de conexión." },
  });
  expect(startAction(failed, "save")).toEqual(pending);
  const saved = settleAction({ status: "saved" });
  expect(startAction(saved, "save")).toBeNull();
  expect(settleAction({ status: "cancelled" })).toEqual({ phase: "cancelled" });
});

it("resolves a lost reply on cancel and keeps cleanup independent of disabled fields", () => {
  const outcome = committedSave(attempt, receipt, {
    data: fields(),
    intent: attempt.submitted.intent,
  });
  expect(saveNotice(outcome.attempt)).toBe("cleanup");
  if (outcome.attempt?.phase !== "cleanup") throw Error("Expected cleanup");
  const lost = afterCleanup(outcome.attempt, false);
  expect(lost).toEqual(outcome);
  expect(afterCleanup(outcome.attempt, true)).toEqual({
    attempt: null,
    result: { status: "saved" },
  });
});

it("retains a distinct File even with identical bytes and filename through cleanup and restoration", () => {
  const newer = new File(["bytes"], file.name);
  const outcome = committedSave(attempt, receipt, {
    data: fields(),
    intent: { kind: "replace", file: newer },
  });
  expect(saveNotice(outcome.attempt)).toBe("cleanup-before-draft");
  if (
    outcome.result.status !== "recovered" ||
    outcome.result.intent.kind !== "replace" ||
    outcome.attempt?.phase !== "cleanup"
  )
    throw Error("Expected staged file");
  expect(outcome.result.intent.file).toBe(newer);
  expect(outcome.result.clinic.template?.id).toBe(savedTemplateId);
  const restored = afterCleanup(outcome.attempt, true);
  expect(saveNotice(restored.attempt)).toBe("draft");
  expect(settleAction(restored.result)).toEqual({ phase: "editing" });
});

it("recovers an invalid edit on Cancel without uploading the submitted file again", () => {
  const result = committedSave(
    attempt,
    { ...receipt, cleanupPending: false },
    { data: fields(" "), intent: attempt.submitted.intent },
  );
  expect(result).toMatchObject({
    attempt: { phase: "draft" },
    result: {
      status: "recovered",
      intent: { kind: "keep" },
      clinic: { name: "Centro" },
    },
  });
});

it("turns clearing an initially empty template field into a staged removal after a lost creation reply", () => {
  const result = committedSave(attempt, receipt, {
    data: fields(),
    intent: { kind: "keep" },
  });
  expect(result.result).toMatchObject({
    status: "recovered",
    intent: { kind: "remove" },
  });
});
