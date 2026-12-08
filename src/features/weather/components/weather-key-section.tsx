"use client";

import { useLocalStorageState } from "ahooks";
import { useFormatter, useTranslations } from "next-intl";
import { useState } from "react";

import { AppButton } from "@/components/app-button";
import { AppConfirm } from "@/components/app-confirm";
import { AppInput } from "@/components/app-input";
import { AppList, AppListItem } from "@/components/app-list";
import { AppSection } from "@/components/app-section";
import { useSetWeatherKey } from "@/features/weather/api/use-weather";
import type { SavedReading } from "@/features/weather/types/weather";
import { READING_KEY } from "@/features/weather/utils/reading";
import { formText } from "@/lib/forms";
import { toastWhen } from "@/lib/toast";

// What a failed save says; a malformed key (400) or a refused one says "rejected"
const ERROR_TEXT: Record<string, "weather.keyFailed" | "weather.limit"> = {
  unavailable: "weather.keyFailed",
  limit: "weather.limit",
};

/** When the phone last read the Weather, on its own clock; nothing before a first reading. */
const LastRead = () => {
  const t = useTranslations();
  const format = useFormatter();
  // Read after mounting, so the server's render and the first one here agree
  const [saved] = useLocalStorageState<SavedReading | undefined>(READING_KEY, {
    getInitialValueInEffect: true,
  });
  if (!saved) return null;
  return (
    <AppListItem
      title={t("weather.lastRead")}
      after={format.dateTime(new Date(saved.weather.readAt), {
        day: "2-digit",
        month: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
        // The phone's zone: next-intl hands the client the server's (UTC in Docker)
        timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      })}
    />
  );
};

/** A saved key, named but never shown, with replace and a remove that asks first. */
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
  const [asking, setAsking] = useState(false);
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
              onClick={() => {
                setAsking(true);
              }}
            >
              {t("weather.remove")}
            </AppButton>
            <AppConfirm
              open={asking}
              onClose={() => {
                setAsking(false);
              }}
              onConfirm={onRemove}
              title={t("weather.removeKeyTitle")}
              text={t("weather.removeKeyText")}
              confirmLabel={t("weather.remove")}
              cancelLabel={t("nav.cancel")}
            />
          </>
        }
      />
      <LastRead />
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
    const removing = key === null;
    const saving = save.mutateAsync(key);
    saving.then(
      (answer) => {
        setSaved(answer.saved);
        setReplacing(false);
      },
      // A failed save says why at the form; a failed removal through the toast
      () => undefined,
    );
    toastWhen(
      saving,
      t(removing ? "toast.keyRemoved" : "toast.keySaved"),
      removing ? t("toast.failed") : undefined,
    );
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
      {save.isError && save.variables !== null && (
        <p role="alert" className="mt-2 text-sm text-destructive">
          {t(ERROR_TEXT[save.error.message] ?? "weather.keyRejected")}
        </p>
      )}
    </AppSection>
  );
};
