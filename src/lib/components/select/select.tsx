"use client";

import type { ComponentProps } from "react";
import { FormField, type FieldProps } from "../form-field/form-field";

export type SelectOption = { value: string; label: string; disabled?: boolean };
export type SelectGroup = {
  label: string;
  options: readonly SelectOption[];
  disabled?: boolean;
};
export type SelectProps = Omit<
  ComponentProps<"select">,
  "children" | "multiple" | "size" | "aria-invalid" | "value" | "defaultValue"
> &
  FieldProps & {
    options: readonly (SelectOption | SelectGroup)[];
    placeholder?: string;
    value?: string;
    defaultValue?: string;
    showRequirement?: boolean;
  };

export function Select({
  label,
  options,
  placeholder,
  value,
  defaultValue,
  help,
  error,
  invalid,
  id,
  required,
  showRequirement,
  disabled,
  className = "",
  "aria-describedby": describedBy,
  ...props
}: SelectProps) {
  const renderOption = (option: SelectOption) => (
    <option key={option.value} value={option.value} disabled={option.disabled}>
      {option.label}
    </option>
  );

  return (
    <FormField
      id={id}
      label={label}
      required={required}
      showRequirement={showRequirement}
      describedBy={describedBy}
      help={help}
      error={error}
      invalid={invalid}
    >
      {(control) => (
        <select
          {...props}
          {...control}
          disabled={disabled}
          value={value}
          defaultValue={
            value !== undefined
              ? undefined
              : (defaultValue ?? (placeholder !== undefined ? "" : undefined))
          }
          className={`min-h-11 w-full min-w-0 rounded-lg border px-3 py-2 text-base text-on-surface focus:outline-2 focus:outline-offset-2 focus:outline-primary disabled:cursor-not-allowed disabled:text-on-surface-variant ${control["aria-invalid"] ? "border-error" : "border-outline-variant/15"} ${disabled ? "bg-surface-container-high" : "bg-surface-container-lowest"} ${className}`}
        >
          {placeholder !== undefined && <option value="">{placeholder}</option>}
          {options.map((item) =>
            "options" in item ? (
              <optgroup
                key={item.label}
                label={item.label}
                disabled={item.disabled}
              >
                {item.options.map(renderOption)}
              </optgroup>
            ) : (
              renderOption(item)
            ),
          )}
        </select>
      )}
    </FormField>
  );
}
