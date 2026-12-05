"use client";

import { useFormatter, useTranslations } from "next-intl";
import { useId } from "react";

import { AppButton } from "@/components/app-button";
import { useAddPasskey, useDeletePasskey } from "@/features/profile/api/use-passkeys";
import { authClient } from "@/lib/auth-client";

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
  const name = passkey.name || t("profile.passkey");
  return (
    <li className="flex items-center justify-between gap-3">
      <span>
        {name}{" "}
        <span className="text-sm text-muted-foreground">
          {t("profile.addedOn", {
            date: format.dateTime(new Date(passkey.createdAt), { dateStyle: "medium" }),
          })}
        </span>
      </span>
      <AppButton
        variant="outline"
        size="sm"
        disabled={disabled}
        aria-label={t("profile.deletePasskey", { name })}
        onClick={onDelete}
      >
        {t("profile.delete")}
      </AppButton>
    </li>
  );
};

/** The user's passkeys: add one, or delete any but the last (the server refuses that too). */
export const PasskeyList = () => {
  const t = useTranslations();
  const headingId = useId();
  const { data: passkeys } = authClient.useListPasskeys();
  const addPasskey = useAddPasskey();
  const deletePasskey = useDeletePasskey();
  const pending = addPasskey.isPending || deletePasskey.isPending;
  const isLast = passkeys?.length === 1;

  return (
    <section aria-labelledby={headingId} className="mt-8 grid gap-3">
      <h2 id={headingId} className="text-sm font-medium">
        {t("profile.passkeys")}
      </h2>
      <ul className="grid gap-2">
        {passkeys?.map((passkey) => (
          <PasskeyRow
            key={passkey.id}
            passkey={passkey}
            disabled={pending || isLast}
            onDelete={() => {
              addPasskey.reset();
              deletePasskey.mutate(passkey.id);
            }}
          />
        ))}
      </ul>
      {isLast && <p className="text-sm text-muted-foreground">{t("profile.lastPasskey")}</p>}
      {(addPasskey.isError || deletePasskey.isError) && (
        <p role="alert" className="text-sm text-destructive">
          {t("profile.passkeyFailed")}
        </p>
      )}
      <AppButton
        variant="outline"
        className="justify-self-start"
        disabled={pending}
        onClick={() => {
          deletePasskey.reset();
          addPasskey.mutate();
        }}
      >
        {t("profile.addPasskey")}
      </AppButton>
    </section>
  );
};
