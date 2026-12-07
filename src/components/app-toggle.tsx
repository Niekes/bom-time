"use client";

import { Toggle } from "konsta/react";

type Props = { label: string; checked: boolean; onChange: (checked: boolean) => void };

/** Konsta's iOS switch for a setting that is on or off, named by the text beside it. */
export const AppToggle = ({ label, checked, onChange }: Props) => (
  <label className="flex w-fit items-center gap-3 text-sm has-focus-visible:outline-2 has-focus-visible:outline-offset-4 has-focus-visible:outline-ring">
    <Toggle
      component="span"
      checked={checked}
      onChange={(event: { target: HTMLInputElement }) => {
        onChange(event.target.checked);
      }}
    />
    {label}
  </label>
);
