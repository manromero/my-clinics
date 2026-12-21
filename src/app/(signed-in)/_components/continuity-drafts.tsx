"use client";

import {
  createContext,
  useContext,
  useEffectEvent,
  useLayoutEffect,
  useRef,
  useState,
  type RefObject,
} from "react";

// One store per signed-in layout generation. Eviction drops the only lookup
// for a URL's token, including all form values and Files associated with it.
export class DraftStore {
  private scopes = new Map<string, object>();
  private retired = false;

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
type Entry<T> = { value: T; focus?: Focus };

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
    const entry: Entry<T> = saved ?? { value: initial() };
    return {
      binding: { store, scope, kind, target, entry },
      value: entry.value,
    };
  }
  const [{ binding, value }, bind] = useState(restore);
  if (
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
      (!store || (!!token.current && store.lookup(scope) === token.current))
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

  function update(change: (previous: T) => T) {
    if (!isCurrent()) return;
    const next = change(current.current.value);
    remember({ ...current.current, value: next });
    bind({ binding, value: next });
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
    return () => {
      window.cancelAnimationFrame(frame);
      document.removeEventListener("focusin", focus);
    };
  }, [binding, input, store]);
  return { value, update, clear, isCurrent };
}
