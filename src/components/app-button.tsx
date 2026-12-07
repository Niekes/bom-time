import { cn } from "cn";
import type { ComponentProps } from "react";

import { Button } from "@/components/ui/button";

const variantMap = {
  primary: "default",
  secondary: "secondary",
  ghost: "ghost",
  outline: "outline",
  error: "destructive",
} as const;

type AppButtonProps = Omit<ComponentProps<typeof Button>, "variant" | "size"> & {
  variant?: keyof typeof variantMap;
  size?: "default" | "icon";
};

/**
 * The house button: shadcn's Button with the app's variant names, always 44px high (Apple's
 * smallest touch target), like AppInput beside it. Lint keeps callers from resizing it.
 */
export const AppButton = ({
  variant = "primary",
  size = "default",
  className,
  ...props
}: AppButtonProps) => (
  <Button
    variant={variantMap[variant]}
    size={size}
    className={cn(size === "icon" ? "size-11" : "h-11 px-4", className)}
    {...props}
  />
);
