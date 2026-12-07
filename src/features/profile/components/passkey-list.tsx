"use client";

import { useFormatter, useTranslations } from "next-intl";
import { useState } from "react";

import { AppButton } from "@/components/app-button";
import { AppConfirm } from "@/components/app-confirm";
import { AppList, AppListButton, AppListItem } from "@/components/app-list";
import { AppSection } from "@/components/app-section";
import { useAddPasskey, useDeletePasskey } from "@/features/profile/api/use-passkeys";
import { authClient } from "@/lib/auth-client";
import { toastWhen } from "@/lib/toast";

/** One passkey: its name, when it was added, and a delete that asks first. */
const PasskeyRow = ({
  passkey,
  disabled,
  onDelete,
}: {
  passkey: { name?: string | undefined; createdAt: Date };
  disabled: boolean;
  onDelete: () => void;
}) => {
  const t = useTranslations();
  const format = useFormatter();
  const [asking, setAsking] = useState(false);
  const name = passkey.name || t("profile.passkey");
  return (
    <AppListItem
      title={name}
      subtitle={t("profile.addedOn", {
        date: format.dateTime(new Date(passkey.createdAt), { dateStyle: "medium" }),
      })}
      after={
        <>
          <AppButton
            variant="ghost"
            className="text-destructive"
            disabled={disabled}
            aria-label={t("profile.deletePasskey", { name })}
            onClick={() => {
              setAsking(true);
            }}
          >
            {t("profile.delete")}
          </AppButton>
          <AppConfirm
            open={asking}
            onClose={() => {
              setAsking(false);
            }}
            onConfirm={onDelete}
            title={t("profile.deletePasskeyTitle", { name })}
            text={t("profile.deletePasskeyText")}
            confirmLabel={t("profile.delete")}
            cancelLabel={t("nav.cancel")}
          />
        </>
      }
    />
  );
};

/** The user's passkeys: add one, or delete any but the last (the server refuses that too). */
export const PasskeyList = () => {
  const t = useTranslations();
  const { data: passkeys } = authClient.useListPasskeys();
  const addPasskey = useAddPasskey();
  const deletePasskey = useDeletePasskey();
  const pending = addPasskey.isPending || deletePasskey.isPending;
  const isLast = passkeys?.length === 1;

  return (
    <AppSection title={t("profile.passkeys")}>
      <AppList>
        {passkeys?.map((passkey) => (
          <PasskeyRow
            key={passkey.id}
            passkey={passkey}
            disabled={pending || isLast}
            onDelete={() => {
              toastWhen(
                deletePasskey.mutateAsync(passkey.id),
                t("toast.passkeyDeleted"),
                t("toast.failed"),
              );
            }}
          />
        ))}
        <AppListButton
          disabled={pending}
          onClick={() => {
            toastWhen(addPasskey.mutateAsync(), t("toast.passkeyAdded"), t("toast.failed"));
          }}
        >
          {t("profile.addPasskey")}
        </AppListButton>
      </AppList>
      {isLast && <p className="mt-2 text-sm text-muted-foreground">{t("profile.lastPasskey")}</p>}
    </AppSection>
  );
};
