"use client";

import { Searchbar } from "konsta/react";
import { useTranslations } from "next-intl";
import { useId, useState } from "react";

type Props = {
  label: string;
  placeholder: string;
  defaultValue: string;
  maxLength: number;
  /** Told what the field holds after each change */
  onChange?: (value: string) => void;
};

/**
 * Konsta's iOS search field, submitted with the keyboard's search key by the form around it as
 * `search`. While in use, Konsta's round glass button beside it empties it and closes the keyboard;
 * no clear button inside the field.
 */
export const AppSearchbar = ({ label, placeholder, defaultValue, maxLength, onChange }: Props) => {
  const t = useTranslations();
  const id = useId();
  const [value, setValue] = useState(defaultValue);
  const change = (next: string) => {
    setValue(next);
    onChange?.(next);
  };
  return (
    <>
      <label htmlFor={id} className="sr-only">
        {label}
      </label>
      <Searchbar
        inputId={id}
        value={value}
        placeholder={placeholder}
        clearButton={false}
        disableButton
        disableButtonLabel={t("nav.cancel")}
        onInput={(event: { target: HTMLInputElement }) => {
          change(event.target.value.slice(0, maxLength));
        }}
        onDisable={() => {
          change("");
        }}
      />
    </>
  );
};
