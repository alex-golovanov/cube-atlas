import { cva, type VariantProps } from "class-variance-authority";
import type { ComponentProps } from "react";

// Adapted from shadcn/ui (MIT). Worktable variants use the local AXGV stylesheet.
const buttonVariants = cva("bt", {
  variants: {
    variant: {
      default: "action",
      outline: "outline",
      ghost: "ghost",
      toggle: "toggle",
    },
    size: { default: null, icon: "icon" },
  },
  defaultVariants: { variant: "default", size: "default" },
});

export function Button({
  className,
  variant = "default",
  size = "default",
  ...props
}: ComponentProps<"button"> & VariantProps<typeof buttonVariants>) {
  return (
    <button
      type="button"
      data-slot="button"
      data-variant={variant}
      data-size={size}
      className={buttonVariants({ variant, size, className })}
      {...props}
    />
  );
}
