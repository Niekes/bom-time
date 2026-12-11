"use client";

import { Checkbox, List, ListItem, Radio } from "konsta/react";
import { useId } from "react";

import { AppSectionTitle } from "@/components/app-section";

type Props<T extends string> = {
  /** Lets a link jump to the group */
  id?: string;
  legend: string;
  /** `lang`: the label's own language, when it differs from the page's */
  options: readonly { value: T; label: string; lang?: string }[];
  checked: readonly T[];
  /** Radios pick one option; checkboxes any number */
  multiple?: boolean;
  onChange: (value: T, on: boolean) => void;
};

/** Konsta's iOS list of radios or checkboxes, under a legend that names the group. */
export const AppChoiceList = <T extends string>({
  id,
  legend,
  options,
  checked,
  multiple = false,
  onChange,
}: Props<T>) => {
  const name = useId();
  const Choice = multiple ? Checkbox : Radio;
  return (
    // Jumped to, it stays clear of the status bar's glass
    <fieldset id={id} className="scroll-mt-(--k-safe-area-top)">
      <AppSectionTitle component="legend">{legend}</AppSectionTitle>
      {/* `!`: Konsta's inset ml-/mr-safe-4 would win over a plain m-0 */}
      <List strong inset className="m-0!">
        {options.map((option) => (
          <ListItem
            key={option.value}
            label
            title={<span lang={option.lang}>{option.label}</span>}
            // Konsta's iOS controls draw no focus ring; keyboard users see the row instead
            className="has-focus-visible:outline-2 has-focus-visible:-outline-offset-2 has-focus-visible:outline-ring"
            media={
              <Choice
                component="div"
                name={name}
                checked={checked.includes(option.value)}
                onChange={(event: { target: HTMLInputElement }) => {
                  onChange(option.value, event.target.checked);
                }}
              />
            }
          />
        ))}
      </List>
    </fieldset>
  );
};
