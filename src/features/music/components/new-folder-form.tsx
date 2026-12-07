"use client";

import { useTranslations } from "next-intl";

import { AppInput } from "@/components/app-input";
import { useCreateFolder } from "@/features/music/api/use-folders";

/** Makes a Folder inside `parentId`, or at the top of the Library for null. */
export const NewFolderForm = ({ parentId }: { parentId: string | null }) => {
  const t = useTranslations();
  const create = useCreateFolder();
  return (
    <form
      className="mb-6 flex items-end gap-2"
      onSubmit={(event) => {
        event.preventDefault();
        const form = event.currentTarget;
        const { value: name } = form.elements.namedItem("name") as HTMLInputElement;
        create.mutate(
          { name, parentId },
          {
            onSuccess: () => {
              form.reset();
            },
          },
        );
      }}
    >
      <AppInput name="name" label={t("music.newFolder")} required maxLength={100} />
      <button
        type="submit"
        disabled={create.isPending}
        className="min-h-11 rounded-md border px-4 text-sm font-medium hover:bg-accent focus-visible:outline-2 focus-visible:outline-offset-2 disabled:opacity-50"
      >
        {t("music.createFolder")}
      </button>
      {create.isError && (
        <p role="alert" className="text-sm text-destructive">
          {t("music.folderActionFailed")}
        </p>
      )}
    </form>
  );
};
