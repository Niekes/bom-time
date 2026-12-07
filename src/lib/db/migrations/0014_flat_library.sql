ALTER TABLE "saved_playlist" DROP CONSTRAINT "saved_playlist_folder_id_music_folder_id_fk";
--> statement-breakpoint
ALTER TABLE "watch_later" DROP CONSTRAINT "watch_later_folder_id_music_folder_id_fk";
--> statement-breakpoint
DROP INDEX "saved_playlist_user_folder_idx";--> statement-breakpoint
DROP INDEX "watch_later_user_folder_idx";--> statement-breakpoint
ALTER TABLE "saved_playlist" DROP COLUMN "folder_id";--> statement-breakpoint
ALTER TABLE "watch_later" DROP COLUMN "folder_id";