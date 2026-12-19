import Link from "next/link";
import type { ComponentPropsWithRef } from "react";
import {
  ActionContent,
  actionClassName,
  actionStyles,
  type ActionIcons,
} from "../action-content/action-content";

export type ActionLinkProps = ComponentPropsWithRef<typeof Link> &
  ActionIcons & {
    variant?: "text" | "primary" | "secondary";
  };

const variants = {
  text: "text-label min-h-11 py-2 text-primary underline underline-offset-4 hover:decoration-2",
  primary: `${actionStyles.medium} ${actionStyles.primary} hover:brightness-90`,
  secondary: `${actionStyles.medium} ${actionStyles.secondary} hover:bg-surface-dim`,
};

/** Navigation with text or button-like presentation. */
export function ActionLink({
  variant = "text",
  startIcon,
  endIcon,
  className = "",
  children,
  ...props
}: ActionLinkProps) {
  return (
    <Link
      {...props}
      className={`${actionClassName} ${variants[variant]} ${className}`}
    >
      <ActionContent startIcon={startIcon} endIcon={endIcon}>
        {children}
      </ActionContent>
    </Link>
  );
}
