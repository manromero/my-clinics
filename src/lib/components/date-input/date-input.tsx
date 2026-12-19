"use client";

import type { ComponentProps } from "react";
import {
  FormField,
  type FieldProps,
  inputFrameClassName,
  inputClassName,
} from "../form-field/form-field";

export type DateInputProps = Omit<
  ComponentProps<"input">,
  | "type"
  | "children"
  | "aria-invalid"
  | "value"
  | "defaultValue"
  | "min"
  | "max"
> &
  FieldProps & {
    inputFormat?: "dd/MM/yyyy";
    value?: string;
    defaultValue?: string;
    min?: string;
    max?: string;
  };

export function DateInput({
  label,
  inputFormat,
  help,
  error,
  invalid,
  id,
  required,
  disabled,
  readOnly,
  className = "",
  "aria-describedby": describedBy,
  ...props
}: DateInputProps) {
  return (
    <FormField
      id={id}
      label={label}
      required={required}
      describedBy={describedBy}
      help={help}
      error={error}
      invalid={invalid}
    >
      {(control) => (
        <div
          className={inputFrameClassName({
            invalid: control["aria-invalid"],
            disabled,
            readOnly,
          })}
        >
          <input
            {...props}
            {...control}
            type={inputFormat ? "text" : "date"}
            inputMode={inputFormat ? "numeric" : undefined}
            placeholder={inputFormat}
            maxLength={inputFormat ? 10 : undefined}
            disabled={disabled}
            readOnly={readOnly}
            className={`${inputClassName} ${className}`}
          />
        </div>
      )}
    </FormField>
  );
}
