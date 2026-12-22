import type { ComponentPropsWithRef } from "react";
import {
  ActionContent,
  actionClassName,
  actionStyles,
  type ActionIcons,
} from "../action-content/action-content";

export type ButtonProps = ComponentPropsWithRef<"button"> &
  ActionIcons & {
    variant?: "primary" | "secondary" | "tertiary" | "destructive";
    size?: "sm" | "md" | "lg";
    pending?: boolean;
  };

const variants = {
  primary: `${actionStyles.primary} enabled:hover:brightness-90`,
  secondary: `${actionStyles.secondary} enabled:hover:bg-surface-dim`,
  tertiary:
    "text-primary enabled:hover:bg-primary/10 enabled:hover:underline underline-offset-4",
  destructive: "bg-error text-on-primary enabled:hover:brightness-90",
};
const sizes = {
  sm: "min-h-11 px-3 py-2 text-caption",
  md: actionStyles.medium,
  lg: "min-h-14 px-6 py-4 text-body",
};

/** Native action button with variants and a pending state. */
export function Button({ size = "md", className = "", ...props }: ButtonProps) {
  return <ButtonBase {...props} className={`${sizes[size]} ${className}`} />;
}

export function ButtonBase({
  variant = "primary",
  startIcon,
  endIcon,
  pending = false,
  disabled = false,
  type = "button",
  className = "",
  children,
  ...props
}: Omit<ButtonProps, "size">) {
  return (
    <button
      {...props}
      type={type}
      disabled={disabled || pending}
      aria-busy={pending || props["aria-busy"]}
      className={`${actionClassName} cursor-pointer disabled:cursor-default disabled:opacity-60 ${variants[variant]} ${className}`}
    >
      <ActionContent
        endIcon={endIcon}
        startIcon={
          pending ? (
            <svg
              aria-hidden="true"
              focusable="false"
              viewBox="0 0 24 24"
              className="size-4 shrink-0 animate-spin motion-reduce:animate-none"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
            >
              <circle cx="12" cy="12" r="9" opacity=".3" />
              <path d="M12 3a9 9 0 0 1 9 9" />
            </svg>
          ) : (
            startIcon
          )
        }
      >
        {children}
      </ActionContent>
    </button>
  );
}
