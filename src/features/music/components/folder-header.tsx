"use client";

import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";

import { ROUTES } from "@/const/routes";
import { useDeleteFolder } from "@/features/music/api/use-folders";
import { MoveToFolder } from "@/features/music/components/move-to-folder";
import type { Folder } from "@/features/music/types/folder";

/** A Folder's name, where it sits and its delete, which opens the level above afterwards. */
export const FolderHeader = ({ folder }: { folder: Folder }) => {
  const t = useTranslations();
  const router = useRouter();
  const remove = useDeleteFolder();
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
        <button
          type="button"
          disabled={remove.isPending}
          onClick={() => {
            remove.mutate(folder.id, {
              onSuccess: () => {
                router.replace(above);
              },
            });
          }}
          className="min-h-11 rounded-md border px-4 text-sm font-medium text-destructive hover:bg-accent focus-visible:outline-2 focus-visible:outline-offset-2 disabled:opacity-50"
        >
          {t("music.deleteFolder")}
        </button>
      </div>
      {remove.isError && (
        <p role="alert" className="w-full text-sm text-destructive">
          {t("music.folderActionFailed")}
        </p>
      )}
    </div>
  );
};
