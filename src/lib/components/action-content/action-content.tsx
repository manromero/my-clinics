import type { ReactNode } from "react";

export const actionClassName =
  "inline-flex max-w-full items-center justify-center gap-2 rounded-lg font-label font-semibold transition-[background-color,filter] duration-(--duration-fast) ease-standard";

export const actionStyles = {
  primary: "bg-linear-to-r from-primary to-primary-container text-on-primary",
  secondary: "bg-surface-container-high text-primary",
  medium: "min-h-12 px-5 py-3 text-label",
};

export type ActionIcons = {
  startIcon?: ReactNode;
  endIcon?: ReactNode;
};

export function ActionContent({
  startIcon,
  endIcon,
  children,
}: ActionIcons & { children?: ReactNode }) {
  return (
    <>
      {startIcon && (
        <span
          aria-hidden="true"
          className="inline-flex shrink-0 [&>svg]:size-4"
        >
          {startIcon}
        </span>
      )}
      {children != null && (
        <span className="min-w-0 [overflow-wrap:anywhere]">{children}</span>
      )}
      {endIcon && (
        <span
          aria-hidden="true"
          className="inline-flex shrink-0 [&>svg]:size-4"
        >
          {endIcon}
        </span>
      )}
    </>
  );
}
