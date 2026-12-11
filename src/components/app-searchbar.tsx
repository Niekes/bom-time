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
  /** Without Cancel where the field has no room for it (a sheet's header) */
  cancel?: boolean;
};

/**
 * Konsta's iOS search field, submitted with the keyboard's search key by the form around it as
 * `search`; Cancel (unless left out) and the clear button empty it.
 */
export const AppSearchbar = ({
  label,
  placeholder,
  defaultValue,
  maxLength,
  onChange,
  cancel = true,
}: Props) => {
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
        clearButtonLabel={t("nav.clear")}
        disableButton={cancel}
        disableButtonLabel={t("nav.cancel")}
        onInput={(event: { target: HTMLInputElement }) => {
          change(event.target.value.slice(0, maxLength));
        }}
        onClear={() => {
          change("");
        }}
        onDisable={() => {
          change("");
        }}
      />
    </>
  );
};
