import type { ReactNode } from "react";
import { ButtonBase, type ButtonProps } from "../button/button";

export type IconButtonProps = Omit<
  ButtonProps,
  "children" | "startIcon" | "endIcon" | "aria-label" | "aria-labelledby"
> & {
  label?: string;
  icon: ReactNode;
};

const sizes = { sm: "size-11", md: "size-12", lg: "size-14" };

/** Icon-only action; a descriptive label is recommended for accessibility. */
export function IconButton({
  label,
  icon,
  size = "md",
  variant = "tertiary",
  className = "",
  ...props
}: IconButtonProps) {
  return (
    <ButtonBase
      {...props}
      aria-label={label}
      variant={variant}
      startIcon={icon}
      className={`shrink-0 ${sizes[size]} ${className}`}
    />
  );
}
