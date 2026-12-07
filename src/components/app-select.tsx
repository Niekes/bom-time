import type { ComponentProps } from "react";

type Props = Omit<ComponentProps<"select">, "className"> & { label: string };

/** A native select, 44px high like AppButton and AppInput; `label` names it for screen readers. */
export const AppSelect = ({ label, ...props }: Props) => (
  <select
    aria-label={label}
    className="h-11 rounded-lg border border-input bg-background px-2.5 text-base focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none disabled:opacity-50 md:text-sm"
    {...props}
  />
);
