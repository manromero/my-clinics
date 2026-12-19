import { useId, type ReactNode } from "react";
import { FieldLabel } from "../field-label/field-label";
import { FieldRequirement } from "../field-requirement/field-requirement";
import { FieldHelp } from "../field-help/field-help";
import { FieldError } from "../field-error/field-error";

export type FieldProps = {
  label: string;
  help?: ReactNode;
  error?: ReactNode;
  invalid?: boolean;
};

type ControlAttributes = {
  id: string;
  required: boolean;
  "aria-invalid": true | undefined;
  "aria-describedby": string | undefined;
};

type FormFieldProps = FieldProps & {
  id?: string;
  required?: boolean;
  showRequirement?: boolean;
  describedBy?: string;
  children: (control: ControlAttributes) => ReactNode;
};

function hasContent(value: ReactNode) {
  return value != null && value !== false && value !== "";
}

export function FormField({
  label,
  help,
  error,
  invalid,
  id,
  required = false,
  showRequirement = true,
  describedBy,
  children,
}: FormFieldProps) {
  const generatedId = useId();
  const controlId = id ?? generatedId;
  const helpId = hasContent(help) ? `${controlId}-help` : undefined;
  const errorId = hasContent(error) ? `${controlId}-error` : undefined;
  const descriptions = new Set(describedBy?.split(/\s+/).filter(Boolean));
  if (helpId) descriptions.add(helpId);
  if (errorId) descriptions.add(errorId);

  return (
    <div className="min-w-0 space-y-2">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <FieldLabel htmlFor={controlId}>{label}</FieldLabel>
        {showRequirement && <FieldRequirement required={required} />}
      </div>
      {children({
        id: controlId,
        required,
        "aria-invalid": invalid || errorId ? true : undefined,
        "aria-describedby": [...descriptions].join(" ") || undefined,
      })}
      {helpId && <FieldHelp id={helpId}>{help}</FieldHelp>}
      {errorId && <FieldError id={errorId}>{error}</FieldError>}
    </div>
  );
}

export function inputFrameClassName({
  invalid,
  disabled,
  readOnly,
}: {
  invalid?: boolean;
  disabled?: boolean;
  readOnly?: boolean;
}) {
  return `flex min-h-11 min-w-0 items-center gap-2 rounded-lg border px-3 focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-primary ${invalid ? "border-error" : "border-outline-variant/15"} ${disabled ? "bg-surface-container-high text-on-surface-variant" : readOnly ? "bg-surface-container-low" : "bg-surface-container-lowest"}`;
}

export const inputClassName =
  "min-h-11 w-full min-w-0 bg-transparent py-2 text-base text-on-surface placeholder:text-on-surface-variant focus:outline-none disabled:cursor-not-allowed disabled:text-on-surface-variant";
