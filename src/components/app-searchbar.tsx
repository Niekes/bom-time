"use client";

import { Searchbar } from "konsta/react";
import { useTranslations } from "next-intl";
import { useId, useState } from "react";

type Props = { label: string; placeholder: string; defaultValue: string; maxLength: number };

/**
 * Konsta's iOS search field, submitted with the keyboard's search key by the form around it as
 * `search`; Cancel and the clear button empty it.
 */
export const AppSearchbar = ({ label, placeholder, defaultValue, maxLength }: Props) => {
  const t = useTranslations();
  const id = useId();
  const [value, setValue] = useState(defaultValue);
  return (
    <>
      <label htmlFor={id} className="sr-only">
        {label}
      </label>
      <Searchbar
        inputId={id}
        value={value}
        placeholder={placeholder}
        clearButtonLabel={t("nav.clear")}
        disableButton
        disableButtonLabel={t("nav.cancel")}
        onInput={(event: { target: HTMLInputElement }) => {
          setValue(event.target.value.slice(0, maxLength));
        }}
        onClear={() => {
          setValue("");
        }}
        onDisable={() => {
          setValue("");
        }}
      />
    </>
  );
};
