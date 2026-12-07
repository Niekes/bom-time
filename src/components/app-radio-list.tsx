"use client";

import { List, ListItem, Radio } from "konsta/react";
import { useId } from "react";

type Props<T extends string> = {
  legend: string;
  options: readonly { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
};

/** Konsta's iOS list of radios: one choice out of a few, under a legend that names the group. */
export const AppRadioList = <T extends string>({ legend, options, value, onChange }: Props<T>) => {
  const name = useId();
  return (
    <fieldset>
      <legend className="mb-3 text-sm font-medium">{legend}</legend>
      {/* `!`: Konsta's inset ml-/mr-safe-4 would win over a plain m-0 */}
      <List strong inset className="m-0!">
        {options.map((option) => (
          <ListItem
            key={option.value}
            label
            // Konsta's iOS radio draws no focus ring; keyboard users see the row instead
            className="has-focus-visible:outline-2 has-focus-visible:-outline-offset-2 has-focus-visible:outline-ring"
            title={option.label}
            media={
              <Radio
                component="div"
                name={name}
                value={option.value}
                checked={option.value === value}
                onChange={() => {
                  onChange(option.value);
                }}
              />
            }
          />
        ))}
      </List>
    </fieldset>
  );
};
