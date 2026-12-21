"use client";

import {
  createContext,
  useContext,
  useEffectEvent,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type RefObject,
} from "react";

// One store per signed-in layout generation. Eviction drops the only lookup
// for a URL's token, including all form values and Files associated with it.
export class DraftStore {
  private scopes = new Map<string, object>();
  private retired = false;
  private completed = new WeakSet<object>();
  private listeners = new Set<() => void>();

  subscribe = (notify: () => void) => {
    this.listeners.add(notify);
    return () => this.listeners.delete(notify);
  };

  isCompleted(revision: object) {
    return this.completed.has(revision);
  }

  complete(revision: object) {
    this.completed.add(revision);
    for (const notify of this.listeners) notify();
  }

  retire() {
    this.retired = true;
    this.scopes.clear();
  }

  lookup(scope: string) {
    return this.scopes.get(scope);
  }

  open(scope: string) {
    if (this.retired) return;
    let token = this.lookup(scope);
    if (!token) {
      token = {};
      this.scopes.set(scope, token);
      const oldest = this.scopes.keys().next();
      if (this.scopes.size > 32 && !oldest.done)
        this.scopes.delete(oldest.value);
    }
    return token;
  }
}

export const ContinuityDrafts = createContext<{
  store: DraftStore;
  scope: string;
} | null>(null);

type Focus = { name: string; radioValue?: string };
type Entry<T> = { value: T; focus?: Focus; revision: object };

function noSubscription() {
  return () => {};
}

// Each form declares its own typed collection. No route imports or casts
// are needed to share the lifetime of a scope.
export function defineDraft<T>() {
  return new WeakMap<object, Map<string | undefined, Entry<T>>>();
}

export function useDraft<T>(
  kind: ReturnType<typeof defineDraft<T>>,
  initial: () => T,
  {
    target,
    input,
  }: {
    target?: string;
    input?: RefObject<HTMLInputElement | null>;
  } = {},
) {
  const context = useContext(ContinuityDrafts);
  const store = context?.store;
  const scope = context?.scope ?? "";
  function restore() {
    const token = store?.lookup(scope);
    const saved = token && kind.get(token)?.get(target);
    const entry: Entry<T> = saved ?? {
      value: initial(),
      revision: {},
    };
    return {
      binding: { store, scope, kind, target, entry },
      entry,
    };
  }
  const [{ binding, entry }, bind] = useState(restore);
  // A confirmed write can finish after navigation. A remounted editor
  // closes only if it still shows the exact submitted revision.
  const completed = useSyncExternalStore(
    store?.subscribe ?? noSubscription,
    () => store?.isCompleted(entry.revision) ?? false,
    () => false,
  );
  if (
    completed ||
    binding.store !== store ||
    binding.scope !== scope ||
    binding.kind !== kind ||
    binding.target !== target
  ) {
    bind(restore());
  }
  const current = useRef(binding.entry);
  const active = useRef<typeof binding | null>(null);
  const token = useRef<object | undefined>(undefined);
  useLayoutEffect(() => {
    active.current = binding;
    token.current = store?.open(scope);
    const entries = token.current && binding.kind.get(token.current);
    current.current = entries?.get(binding.target) ?? binding.entry;
    return () => {
      active.current = null;
    };
  }, [binding, scope, store]);

  function isCurrent() {
    return (
      active.current === binding &&
      (!store ||
        (!!token.current &&
          store.lookup(scope) === token.current &&
          !store.isCompleted(current.current.revision)))
    );
  }

  function remember(entry: Entry<T>) {
    current.current = entry;
    const key = token.current;
    if (!key) return;
    let values = kind.get(key);
    if (!values) {
      values = new Map();
      kind.set(key, values);
    }
    values.set(target, entry);
  }

  function complete(revision = entry.revision) {
    const key = store?.lookup(scope);
    const entries = key && kind.get(key);
    if (entries?.get(target)?.revision !== revision) return false;
    entries.delete(target);
    store?.complete(revision);
    return true;
  }

  function update(change: (previous: T) => T) {
    if (!isCurrent()) return;
    const next = {
      ...current.current,
      value: change(current.current.value),
      revision: {},
    };
    remember(next);
    bind({ binding, entry: next });
    return () => complete(next.revision);
  }

  function clear() {
    if (!isCurrent()) return;
    if (token.current) kind.get(token.current)?.delete(target);
    active.current = null;
    bind(restore());
  }

  const rememberFocus = useEffectEvent((event: FocusEvent) => {
    const field = event.target;
    if (
      (field instanceof HTMLInputElement ||
        field instanceof HTMLSelectElement ||
        field instanceof HTMLTextAreaElement) &&
      field.form &&
      field.form === input?.current?.form &&
      isCurrent()
    ) {
      remember({
        ...current.current,
        focus: {
          name: field.name,
          radioValue:
            field instanceof HTMLInputElement && field.type === "radio"
              ? field.value
              : undefined,
        },
      });
    }
  });
  useLayoutEffect(() => {
    if (!input || !store) return;
    const saved = binding.entry.focus;
    const stopRestore = () => window.cancelAnimationFrame(frame);
    const frame = window.requestAnimationFrame(() => {
      const form = input.current?.form;
      const control = saved?.radioValue
        ? [
            ...(form?.querySelectorAll<HTMLInputElement>(
              'input[type="radio"]',
            ) ?? []),
          ].find((node) => node.value === saved.radioValue)
        : saved?.name
          ? form?.elements.namedItem(saved.name)
          : null;
      if (control instanceof HTMLElement)
        control.focus({ preventScroll: true });
    });
    const focus = (event: FocusEvent) => rememberFocus(event);
    document.addEventListener("focusin", focus);
    document.addEventListener("pointerdown", stopRestore, { once: true });
    document.addEventListener("keydown", stopRestore, { once: true });
    return () => {
      window.cancelAnimationFrame(frame);
      document.removeEventListener("focusin", focus);
      document.removeEventListener("pointerdown", stopRestore);
      document.removeEventListener("keydown", stopRestore);
    };
  }, [binding, input, store]);
  return {
    value: entry.value,
    update,
    clear,
    complete: () => complete(),
    isCurrent,
  };
}
