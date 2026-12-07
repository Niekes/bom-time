import type { ComponentProps } from "react";

type Props = Omit<ComponentProps<"select">, "className"> & { label: string };

/**
 * A native select, 44px high like AppButton and AppInput; `label` names it for screen readers.
 * Built here because Konsta's select is a whole list row with its own label, and shadcn's
 * native-select needs lucide-react, which this app does not install; the classes are
 * AppInput's.
 */
export const AppSelect = ({ label, ...props }: Props) => (
  <select
    aria-label={label}
    className="h-11 rounded-lg border border-input bg-background px-2.5 text-base focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none disabled:opacity-50 md:text-sm"
    {...props}
  />
);
