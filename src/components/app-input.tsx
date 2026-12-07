import { type ComponentProps, useId } from "react";

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

type AppInputProps = Omit<ComponentProps<typeof Input>, "className"> & { label: string };

/**
 * A labelled text input, 44px high like the AppButton beside it; the label is always rendered
 * so every field has an accessible name.
 */
export const AppInput = ({ label, id, ...props }: AppInputProps) => {
  const fallbackId = useId();
  const inputId = id ?? fallbackId;
  return (
    <div className="grid gap-1.5">
      <Label htmlFor={inputId}>{label}</Label>
      <Input id={inputId} className="h-11" {...props} />
    </div>
  );
};
