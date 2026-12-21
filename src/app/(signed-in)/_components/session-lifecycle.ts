import {
  sameSession,
  type SessionContext,
} from "@/lib/supabase/session-context";

export type SessionStatus =
  | "hydrating"
  | "checking"
  | "visible"
  | "notice"
  | "failed"
  | "retired"
  | "unavailable";

export type SessionState = {
  status: SessionStatus;
  context: SessionContext;
  pending: boolean;
};

type Observation = { marker: SessionContext | null; now: number };
export type SessionEvent =
  | ({ type: "activate" | "return" | "failure" } & Observation)
  | ({ type: "renew"; context: SessionContext } & Observation)
  | { type: "expire"; hidden: boolean }
  | { type: "suspend" | "retire" | "unavailable" };

export function isVisible(status: SessionStatus) {
  return status === "visible" || status === "notice";
}

export function isTerminal(status: SessionStatus) {
  return status === "retired" || status === "unavailable";
}

// Only activation of a server render or a successful renewal can establish
// continuity. Seeing a matching cookie later cannot lift a blocking check.
export function canReuseSession(state: SessionState, observation: Observation) {
  return (
    isVisible(state.status) &&
    sameSession(state.context, observation.marker, observation.now)
  );
}

export function transitionSession(
  state: SessionState,
  event: SessionEvent,
): SessionState {
  if (isTerminal(state.status)) return state;
  switch (event.type) {
    case "retire":
      return { ...state, status: "retired", pending: false };
    case "unavailable":
      return { ...state, status: "unavailable", pending: false };
    case "activate":
      if (state.status !== "hydrating" && !isVisible(state.status))
        return { ...state, status: "checking", pending: true };
      if (!sameSession(state.context, event.marker, event.now))
        return { ...state, status: "checking", pending: true };
      return state.status === "hydrating"
        ? { ...state, status: "visible" }
        : state;
    case "return":
      return {
        ...state,
        status: canReuseSession(state, event) ? state.status : "checking",
        pending: true,
      };
    case "suspend":
      return { ...state, status: "checking", pending: false };
    case "expire":
      return {
        ...state,
        status: "checking",
        pending: state.pending || !event.hidden,
      };
    case "failure":
      if (!state.pending) return state;
      return {
        ...state,
        status: canReuseSession(state, event) ? "notice" : "failed",
        pending: false,
      };
    case "renew":
      if (!state.pending) return state;
      if (
        event.context.generation !== state.context.generation ||
        (event.marker && event.marker.generation !== state.context.generation)
      )
        return { ...state, status: "retired", pending: false };
      if (!sameSession(event.context, event.marker, event.now))
        return { ...state, status: "failed", pending: false };
      return { context: event.context, status: "visible", pending: false };
  }
}
