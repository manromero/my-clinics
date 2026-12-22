"use client";

import type { ComponentProps, ReactNode } from "react";
import {
  FormField,
  type FieldProps,
  inputFrameClassName,
  inputClassName,
} from "../form-field/form-field";

export type TextInputProps = Omit<
  ComponentProps<"input">,
  "type" | "children" | "aria-invalid"
> &
  FieldProps & {
    leadingAdornment?: ReactNode;
    trailingAdornment?: ReactNode;
  };

export function TextInput({
  label,
  help,
  error,
  invalid,
  leadingAdornment,
  trailingAdornment,
  id,
  required,
  disabled,
  readOnly,
  className = "",
  "aria-describedby": describedBy,
  ...props
}: TextInputProps) {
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
          {leadingAdornment != null && (
            <span
              aria-hidden="true"
              inert
              className="pointer-events-none flex max-w-1/4 shrink-0 items-center overflow-hidden text-on-surface-variant [&_svg]:size-5"
            >
              {leadingAdornment}
            </span>
          )}
          <input
            {...props}
            {...control}
            type="text"
            disabled={disabled}
            readOnly={readOnly}
            className={`${inputClassName} ${className}`}
          />
          {trailingAdornment != null && (
            <span
              aria-hidden="true"
              inert
              className="pointer-events-none flex max-w-1/4 shrink-0 items-center overflow-hidden text-on-surface-variant [&_svg]:size-5"
            >
              {trailingAdornment}
            </span>
          )}
        </div>
      )}
    </FormField>
  );
}
