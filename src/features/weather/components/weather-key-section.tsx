"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";

import { AppButton } from "@/components/app-button";
import { AppInput } from "@/components/app-input";
import { AppList, AppListItem } from "@/components/app-list";
import { AppSection } from "@/components/app-section";
import { useSetWeatherKey } from "@/features/weather/api/use-weather";
import { formText } from "@/lib/forms";

// What a failed save says; a malformed key (400) or a refused one says "rejected"
const ERROR_TEXT: Record<string, "weather.keyFailed" | "weather.limit"> = {
  unavailable: "weather.keyFailed",
  limit: "weather.limit",
};

/** A saved key, named but never shown, with replace and remove. */
const SavedKey = ({
  disabled,
  onReplace,
  onRemove,
}: {
  disabled: boolean;
  onReplace: () => void;
  onRemove: () => void;
}) => {
  const t = useTranslations();
  return (
    <AppList>
      <AppListItem
        title={t("weather.keySaved")}
        after={
          <>
            <AppButton variant="ghost" disabled={disabled} onClick={onReplace}>
              {t("weather.replace")}
            </AppButton>
            <AppButton
              variant="ghost"
              className="text-destructive"
              disabled={disabled}
              onClick={onRemove}
            >
              {t("weather.remove")}
            </AppButton>
          </>
        }
      />
    </AppList>
  );
};

/** The field a key is entered in; with onCancel it replaces a saved key and can go back. */
const KeyForm = ({
  disabled,
  onSave,
  onCancel,
}: {
  disabled: boolean;
  onSave: (key: string) => void;
  onCancel?: (() => void) | undefined;
}) => {
  const t = useTranslations();
  return (
    <form
      className="grid gap-3"
      onSubmit={(event) => {
        event.preventDefault();
        onSave(formText(new FormData(event.currentTarget), "key").trim());
      }}
    >
      <AppInput
        label={t("weather.key")}
        name="key"
        type="password"
        autoComplete="off"
        spellCheck={false}
        required
        pattern="\s*[0-9a-fA-F]{32}\s*"
      />
      <p className="text-sm text-muted-foreground">{t("weather.keyHint")}</p>
      <div className="flex gap-2">
        <AppButton type="submit" disabled={disabled}>
          {t("weather.save")}
        </AppButton>
        {onCancel && (
          <AppButton type="button" variant="ghost" onClick={onCancel}>
            {t("nav.cancel")}
          </AppButton>
        )}
      </div>
    </form>
  );
};

/** The user's Weather Key on Profile: entered once, then only replaced or removed, never shown. */
export const WeatherKeySection = ({ saved: initial }: { saved: boolean }) => {
  const t = useTranslations();
  const [saved, setSaved] = useState(initial);
  const [replacing, setReplacing] = useState(false);
  const save = useSetWeatherKey();

  const submit = (key: string | null) => {
    save.mutate(key, {
      onSuccess: (answer) => {
        setSaved(answer.saved);
        setReplacing(false);
      },
    });
  };
  const replace = (on: boolean) => () => {
    save.reset();
    setReplacing(on);
  };

  return (
    <AppSection title={t("weather.title")}>
      {saved && !replacing ? (
        <SavedKey
          disabled={save.isPending}
          onReplace={replace(true)}
          onRemove={() => {
            submit(null);
          }}
        />
      ) : (
        <KeyForm
          disabled={save.isPending}
          onSave={submit}
          onCancel={replacing ? replace(false) : undefined}
        />
      )}
      {save.isError && (
        <p role="alert" className="mt-2 text-sm text-destructive">
          {t(ERROR_TEXT[save.error.message] ?? "weather.keyRejected")}
        </p>
      )}
    </AppSection>
  );
};
