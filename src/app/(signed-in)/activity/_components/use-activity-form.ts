import {
  useDraftState,
  useDraftFocus,
} from "../../_components/continuity-drafts";
import { useLayoutEffect, useRef, useState, type FormEvent } from "react";
import {
  evaluateActivity,
  initialActivityFields,
  type ActivityDraft,
  type ActivityFields,
  type ActivityEntryContext,
} from "@/lib/activity/activity-entry";

export function useActivityForm(
  context: ActivityEntryContext,
  onSave: (draft: ActivityDraft) => void,
  error?: string,
) {
  const draftKey = "activity-form:" + (context.row?.id ?? "new");
  const [fields, setFields] = useDraftState(draftKey, () =>
    initialActivityFields(context),
  );
  const result = evaluateActivity(fields, context);
  const [submissions, setSubmissions] = useState(0);
  const focusError = useRef<HTMLElement | null>(null);
  const dateInput = useRef<HTMLInputElement>(null);
  useDraftFocus(dateInput, draftKey);
  useLayoutEffect(() => {
    focusError.current?.focus();
    focusError.current = null;
  }, [submissions]);
  useLayoutEffect(() => {
    if (error) dateInput.current?.form?.scrollIntoView({ block: "start" });
  }, [error]);

  function change<K extends keyof ActivityFields>(
    field: K,
    value: ActivityFields[K],
  ) {
    setFields((current) => ({ ...current, [field]: value }));
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    if (result.draft) return onSave(result.draft);
    const field = (["date", "clinic", "price", "direct"] as const).find(
      (key) => result.errors[key],
    );
    const control = field && event.currentTarget.elements.namedItem(field);
    if (control instanceof HTMLElement) focusError.current = control;
    setSubmissions((current) => current + 1);
  }
  return {
    ...result,
    fields,
    change,
    dateInput,
    submit,
    errors: submissions ? result.errors : undefined,
  };
}
