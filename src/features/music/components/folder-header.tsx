"use client";

import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useState } from "react";

import { AppButton } from "@/components/app-button";
import { AppConfirm } from "@/components/app-confirm";
import { ROUTES } from "@/const/routes";
import { useDeleteFolder } from "@/features/music/api/use-folders";
import { MoveToFolder } from "@/features/music/components/move-to-folder";
import type { Folder } from "@/features/music/types/folder";

/** A Folder's name, where it sits and its delete, which opens the level above afterwards. */
export const FolderHeader = ({ folder }: { folder: Folder }) => {
  const t = useTranslations();
  const router = useRouter();
  const remove = useDeleteFolder();
  const [asking, setAsking] = useState(false);
  const above = folder.parentId ? `${ROUTES.musicFolder}/${folder.parentId}` : ROUTES.musicLibrary;
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <h2 className="text-xl font-semibold">{folder.name}</h2>
      <div className="flex flex-wrap items-end gap-2">
        <MoveToFolder
          item={{ kind: "folder", id: folder.id }}
          title={folder.name}
          current={folder.parentId}
        />
        <AppButton
          type="button"
          disabled={remove.isPending}
          onClick={() => {
            setAsking(true);
          }}
          variant="outline"
          className="text-destructive"
        >
          {t("music.deleteFolder")}
        </AppButton>
      </div>
      <AppConfirm
        open={asking}
        onClose={() => {
          setAsking(false);
        }}
        onConfirm={() => {
          remove.mutate(folder.id, {
            onSuccess: () => {
              router.replace(above);
            },
          });
        }}
        title={t("music.deleteFolderTitle", { name: folder.name })}
        text={t("music.deleteFolderText")}
        confirmLabel={t("music.delete")}
        cancelLabel={t("nav.cancel")}
        destructive
      />
      {remove.isError && (
        <p role="alert" className="w-full text-sm text-destructive">
          {t("music.folderActionFailed")}
        </p>
      )}
    </div>
  );
};
