import type { ComponentProps } from "react";

// The player only uses horizontal groups of native buttons.
export function ButtonGroup(props: ComponentProps<"div">) {
  return (
    // biome-ignore lint/a11y/useSemanticElements: Named button groups use the shadcn/ui group pattern.
    <div
      role="group"
      data-slot="button-group"
      data-orientation="horizontal"
      {...props}
    />
  );
}
