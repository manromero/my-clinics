// @vitest-environment node

import { expect, it } from "vitest";
import {
  canReuseSession,
  transitionSession,
  type SessionState,
} from "./session-lifecycle";

const context = { generation: "a".repeat(64), expiresAt: 10, verifiedAt: 1 };
const initial: SessionState = { status: "hydrating", context, pending: false };
const fresh = { marker: context, now: 9999 };
const active = transitionSession(initial, { type: "activate", ...fresh });
const returning = transitionSession(active, { type: "return", ...fresh });
const renewed = { ...context, expiresAt: 20, verifiedAt: 10001 };
const success = {
  type: "renew",
  context: renewed,
  marker: renewed,
  now: 10002,
} as const;

it("allows initial server content only with a matching unexpired marker", () => {
  expect(canReuseSession(initial, fresh)).toBe(false);
  expect(active).toEqual({ context, status: "visible", pending: false });
  for (const marker of [
    null,
    { ...context, expiresAt: 9 },
    { ...context, generation: "b".repeat(64) },
  ]) {
    expect(
      transitionSession(initial, { type: "activate", marker, now: 9999 }),
    ).toMatchObject({ status: "checking", pending: true });
  }
});

it("keeps routine returns usable during a single check and recovers after offline failure", () => {
  expect(returning).toMatchObject({ status: "visible", pending: true });
  expect(transitionSession(returning, { type: "return", ...fresh })).toEqual(
    returning,
  );
  const offline = transitionSession(returning, { type: "failure", ...fresh });
  expect(offline).toMatchObject({ status: "notice", pending: false });
  expect(canReuseSession(offline, fresh)).toBe(true);
  const reconnect = transitionSession(offline, { type: "return", ...fresh });
  expect(transitionSession(reconnect, success)).toEqual({
    context: renewed,
    status: "visible",
    pending: false,
  });
});

it("blocks at exact expiry during an overlapping request and defers hidden checks", () => {
  expect(canReuseSession(returning, { marker: renewed, now: 10000 })).toBe(
    false,
  );
  const expired = transitionSession(returning, {
    type: "expire",
    hidden: false,
  });
  expect(expired).toMatchObject({ status: "checking", pending: true });
  expect(transitionSession(expired, { type: "failure", ...fresh }).status).toBe(
    "failed",
  );
  expect(transitionSession(expired, success).status).toBe("visible");
  expect(
    transitionSession(active, { type: "expire", hidden: true }),
  ).toMatchObject({ status: "checking", pending: false });
});

it("requires a fresh response after suspension even when the marker still matches", () => {
  const suspended = transitionSession(returning, { type: "suspend" });
  expect(transitionSession(suspended, success)).toBe(suspended);
  expect(
    transitionSession(suspended, { type: "activate", ...fresh }).status,
  ).toBe("checking");
  const restored = transitionSession(suspended, { type: "return", ...fresh });
  const failed = transitionSession(restored, { type: "failure", ...fresh });
  expect(failed.status).toBe("failed");
  const retry = transitionSession(failed, { type: "return", ...fresh });
  expect(canReuseSession(retry, fresh)).toBe(false);
  expect(transitionSession(retry, success).status).toBe("visible");
});

it("never restores spent generations or a lost fence from a delayed response", () => {
  const changed = { ...renewed, generation: "b".repeat(64) };
  for (const terminal of [
    transitionSession(returning, { type: "retire" }),
    transitionSession(returning, { ...success, marker: changed }),
    transitionSession(returning, { ...success, context: changed }),
    transitionSession(returning, { type: "unavailable" }),
  ]) {
    expect(canReuseSession(terminal, fresh)).toBe(false);
    expect(transitionSession(terminal, success)).toBe(terminal);
    expect(transitionSession(terminal, { type: "return", ...fresh })).toBe(
      terminal,
    );
  }
});
