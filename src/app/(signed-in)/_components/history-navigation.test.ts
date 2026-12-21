import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { createDataRefresh } from "./data-invalidation";
import { createHistoryNavigation } from "./history-navigation";

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
  window.history.replaceState({}, "", "/activity");
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

function setup() {
  const session = { eligible: vi.fn(() => true), returned: vi.fn() };
  const refresh = vi.fn();
  const data = createDataRefresh(session.eligible, refresh);
  const replace = vi.fn();
  const setStatus = vi.fn();
  const navigation = createHistoryNavigation({
    session,
    data,
    replace,
    setStatus,
  });
  const stop = navigation.start(document.body);
  return { navigation, stop, refresh, replace, setStatus, data, session };
}

function visit(url: string) {
  window.history.pushState({}, "", url);
  window.dispatchEvent(new PopStateEvent("popstate"));
}

it("reuses the 32 most recent render identities and retries an evicted entry locally", async () => {
  const { navigation, stop, refresh, setStatus, replace } = setup();
  try {
    for (let i = 0; i < 33; i++) {
      const href = "/activity?page=" + i;
      window.history.pushState({}, "", href);
      navigation.pageRendered(href, String(i), 1);
    }
    visit("/activity?page=1");
    expect(setStatus).toHaveBeenLastCalledWith("ready");
    visit("/activity?page=0");
    expect(setStatus).toHaveBeenLastCalledWith("loading");
    navigation.pageRendered("/activity?page=0", "0", 1);
    await Promise.resolve();
    expect(refresh).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(8000);
    expect(setStatus).toHaveBeenLastCalledWith("slow");
    navigation.retry();
    expect(refresh).toHaveBeenCalledTimes(2);
    expect(replace).not.toHaveBeenCalled();
    navigation.pageRendered("/activity?page=0", "0", 1);
    expect(setStatus).toHaveBeenLastCalledWith("retrying");
    navigation.pageRendered("/activity?page=0", "renewed", Date.now());
    vi.advanceTimersByTime(9000);
    expect(setStatus).toHaveBeenLastCalledWith("ready");
  } finally {
    stop();
  }
});

it("cancels a superseded history request when a link commits", async () => {
  const { navigation, stop, refresh, setStatus, replace } = setup();
  try {
    visit("/summary");
    navigation.pageRendered("/summary", "old", 1);
    window.history.pushState({}, "", "/clinics");
    navigation.pageRendered("/clinics", "new", Date.now());
    navigation.pageRendered("/summary", "late", Date.now());
    await Promise.resolve();
    vi.advanceTimersByTime(9000);
    navigation.retry();
    expect(refresh).not.toHaveBeenCalled();
    expect(replace).not.toHaveBeenCalled();
    expect(setStatus).toHaveBeenLastCalledWith("ready");
  } finally {
    stop();
  }
});

it("disposes popstate, queued refresh and timeout before remount", async () => {
  const first = setup();
  visit("/summary");
  first.navigation.pageRendered("/summary", "old", 1);
  first.stop();
  first.setStatus.mockClear();
  const second = setup();
  try {
    visit("/summary");
    await Promise.resolve();
    vi.advanceTimersByTime(8000);
    expect(first.setStatus).not.toHaveBeenCalled();
    expect(first.refresh).not.toHaveBeenCalled();
    expect(second.setStatus.mock.calls).toEqual([["loading"], ["slow"]]);
    second.navigation.retry();
    expect(second.replace).toHaveBeenCalledExactlyOnceWith("/summary", {
      scroll: false,
    });
  } finally {
    second.stop();
  }
});
