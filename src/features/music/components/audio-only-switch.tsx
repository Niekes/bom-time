"use client";

import { useTranslations } from "next-intl";

type Props = { checked: boolean; onChange: (checked: boolean) => void };

/** Audio-only mode on or off. A native switch where supported, a checkbox elsewhere. */
export const AudioOnlySwitch = ({ checked, onChange }: Props) => {
  const t = useTranslations();
  return (
    <label className="mt-3 flex w-fit items-center gap-2 text-sm">
      <input
        type="checkbox"
        // The switch attribute is not in React's types yet
        {...{ switch: "" }}
        checked={checked}
        onChange={(event) => {
          onChange(event.target.checked);
        }}
        className="accent-primary focus-visible:outline-2 focus-visible:outline-offset-4"
      />
      {t("music.audioOnly")}
    </label>
  );
};
