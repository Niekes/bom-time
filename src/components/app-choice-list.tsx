"use client";

import { Checkbox, List, ListItem, Radio } from "konsta/react";
import { useId } from "react";

type Props<T extends string> = {
  legend: string;
  options: readonly { value: T; label: string }[];
  checked: readonly T[];
  /** Radios pick one option; checkboxes any number */
  multiple?: boolean;
  onChange: (value: T, on: boolean) => void;
};

/** Konsta's iOS list of radios or checkboxes, under a legend that names the group. */
export const AppChoiceList = <T extends string>({
  legend,
  options,
  checked,
  multiple = false,
  onChange,
}: Props<T>) => {
  const name = useId();
  const Choice = multiple ? Checkbox : Radio;
  return (
    <fieldset>
      <legend className="mb-3 text-sm font-medium">{legend}</legend>
      {/* `!`: Konsta's inset ml-/mr-safe-4 would win over a plain m-0 */}
      <List strong inset className="m-0!">
        {options.map((option) => (
          <ListItem
            key={option.value}
            label
            title={option.label}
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
