import { Activity } from "react";
import { act, renderHook } from "@testing-library/react";
import { it, expect } from "vitest";
import {
  ContinuityDrafts,
  defineDraft,
  DraftStore,
  useDraft,
} from "./continuity-drafts";

const fields = defineDraft<{ name: string; amount: string }>();
function setup(store = new DraftStore()) {
  const view = { scope: "/clinics", visible: true };
  const hook = renderHook(
    (target: string) =>
      useDraft(fields, () => ({ name: "", amount: "" }), { target }),
    {
      initialProps: "1",
      wrapper: ({ children }) => (
        <ContinuityDrafts value={{ store, scope: view.scope }}>
          <Activity mode={view.visible ? "visible" : "hidden"}>
            {children}
          </Activity>
        </ContinuityDrafts>
      ),
    },
  );
  return { ...hook, view, store };
}

it("keeps exact targets and rejects old callbacks after a switch, clear or unmount", () => {
  const { result, rerender, unmount, store } = setup();
  const first = result.current;
  act(() => first.update((previous) => ({ ...previous, name: "one" })));
  rerender("10");
  expect(result.current.value.name).toBe("");
  act(() =>
    result.current.update((previous) => ({ ...previous, name: "ten" })),
  );
  act(() => first.clear());
  rerender("1");
  expect(result.current.value.name).toBe("one");
  const restored = result.current;
  act(() => restored.clear());
  act(() => restored.update((previous) => ({ ...previous, name: "late" })));
  expect(result.current.value.name).toBe("");
  rerender("10");
  expect(result.current.value.name).toBe("ten");
  const last = result.current;
  unmount();
  last.clear();
  const next = setup(store);
  expect(next.result.current.value.name).toBe("");
  next.rerender("10");
  expect(next.result.current.value.name).toBe("ten");
});

it("resumes the latest fields after layout effects disconnect and reconnect", () => {
  const { view, result, rerender } = setup();
  act(() =>
    result.current.update((previous) => ({ ...previous, name: "latest" })),
  );
  view.visible = false;
  rerender("1");
  view.visible = true;
  rerender("1");
  act(() =>
    result.current.update((previous) => ({ ...previous, amount: "2," })),
  );
  expect(result.current.value).toEqual({ name: "latest", amount: "2," });
});

it("bounds retention to 32 scopes and cannot recreate evicted or retired values", () => {
  const { view, result, rerender, store } = setup();
  const old = result.current;
  act(() => old.update((previous) => ({ ...previous, name: "old" })));
  for (let page = 1; page <= 32; page++) {
    view.scope = "/activity?page=" + page;
    rerender("1");
    expect(result.current.value.name).toBe("");
    act(() =>
      result.current.update((previous) => ({
        ...previous,
        name: String(page),
      })),
    );
  }
  act(() => old.update((previous) => ({ ...previous, name: "stale" })));
  view.scope = "/activity?page=1";
  rerender("1");
  expect(result.current.value.name).toBe("1");
  view.scope = "/clinics";
  rerender("1");
  expect(result.current.value.name).toBe("");
  const late = result.current;
  store.retire();
  act(() => late.update((previous) => ({ ...previous, name: "private" })));
  expect(late.isCurrent()).toBe(false);
  expect(setup(store).result.current.value.name).toBe("");
});

it("settles only the exact submitted revision, including identical retyped values", () => {
  const { result, rerender, store } = setup();
  act(() =>
    result.current.update((previous) => ({ ...previous, name: "submitted" })),
  );
  const submitted = result.current;
  rerender("10");
  act(() =>
    result.current.update((previous) => ({ ...previous, name: "ten" })),
  );
  act(() => submitted.complete());
  expect(result.current.value.name).toBe("ten");
  rerender("1");
  expect(result.current.value.name).toBe("");
  act(() =>
    result.current.update((previous) => ({ ...previous, name: "submitted" })),
  );
  const newer = result.current;
  act(() => submitted.complete());
  expect(result.current.value.name).toBe("submitted");
  store.retire();
  expect(newer.complete()).toBe(false);
});
