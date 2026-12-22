import {
  useLayoutEffect,
  useRef,
  useState,
  type FormEvent,
  type RefObject,
} from "react";
import {
  evaluateActivity,
  type ActivityDraft,
  type ActivityFields,
  type ActivityEntryContext,
} from "@/lib/activity/activity-entry";

export type ActivityFormState = {
  fields: ActivityFields;
  dateInput: RefObject<HTMLInputElement | null>;
  change: <K extends keyof ActivityFields>(
    field: K,
    value: ActivityFields[K],
  ) => void;
};

export function useActivityForm(
  { fields, dateInput, change }: ActivityFormState,
  context: ActivityEntryContext,
  onSave: (draft: ActivityDraft) => void,
  error?: string,
) {
  const result = evaluateActivity(fields, context);
  const [submissions, setSubmissions] = useState(0);
  const focusError = useRef<HTMLElement | null>(null);
  useLayoutEffect(() => {
    focusError.current?.focus();
    focusError.current = null;
  }, [submissions]);
  useLayoutEffect(() => {
    if (error) dateInput.current?.form?.scrollIntoView({ block: "start" });
  }, [error, dateInput]);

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
