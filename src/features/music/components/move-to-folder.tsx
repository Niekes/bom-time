"use client";

import { useTranslations } from "next-intl";

import { AppSelect } from "@/components/app-select";
import { type Movable, useFolders, useMove } from "@/features/music/api/use-folders";
import { folderPaths, isInside } from "@/features/music/utils/folder-tree";

type Props = {
  item: Movable;
  /** The item's name, for the picker's label */
  title: string;
  /** The Folder it is in now; null at the top */
  current: string | null;
};

/** Picks the Folder a folder or saved item goes into; shown once the user has folders. */
export const MoveToFolder = ({ item, title, current }: Props) => {
  const t = useTranslations();
  const folders = useFolders();
  const move = useMove();
  if (!folders.data?.length) return null;
  const tree = folders.data;
  const paths = folderPaths(tree);
  // Never into itself or below it; the server refuses that too
  const targets = tree
    .filter((folder) => item.kind !== "folder" || !isInside(tree, folder.id, item.id))
    .map((folder) => ({ id: folder.id, path: paths.get(folder.id) as string }))
    .toSorted((a, b) => a.path.localeCompare(b.path));
  return (
    <div className="grid gap-1 text-sm">
      <AppSelect
        label={t("music.moveTo", { title })}
        value={current ?? ""}
        disabled={move.isPending}
        onChange={(event) => {
          move.mutate({ ...item, to: event.target.value || null });
        }}
      >
        <option value="">{t("music.libraryTop")}</option>
        {targets.map((folder) => (
          <option key={folder.id} value={folder.id}>
            {folder.path}
          </option>
        ))}
      </AppSelect>
      {move.isError && (
        <span role="alert" className="text-destructive">
          {t("music.folderActionFailed")}
        </span>
      )}
    </div>
  );
};
