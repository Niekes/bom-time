"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";

import { ROUTES } from "@/const/routes";
import { useFolders } from "@/features/music/api/use-folders";

/** The Folders directly inside `parentId` (the top for null), each a link; nothing when there are none. */
export const FolderLinks = ({ parentId }: { parentId: string | null }) => {
  const t = useTranslations();
  const folders = useFolders();
  const here = folders.data?.filter((folder) => folder.parentId === parentId) ?? [];
  if (here.length === 0) return null;
  return (
    <nav aria-label={t("music.folders")} className="mb-6">
      <ul className="flex flex-wrap gap-2">
        {here.map((folder) => (
          <li key={folder.id}>
            <Link
              href={`${ROUTES.musicFolder}/${folder.id}`}
              className="flex min-h-11 items-center rounded-md border px-4 font-medium hover:bg-accent focus-visible:outline-2 focus-visible:outline-offset-2"
            >
              {folder.name}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
};
