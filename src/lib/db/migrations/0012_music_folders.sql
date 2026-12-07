CREATE TABLE "music_folder" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"parent_id" uuid,
	"name" text NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "saved_playlist" ADD COLUMN "folder_id" uuid;--> statement-breakpoint
ALTER TABLE "watch_later" ADD COLUMN "folder_id" uuid;--> statement-breakpoint
ALTER TABLE "music_folder" ADD CONSTRAINT "music_folder_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "music_folder" ADD CONSTRAINT "music_folder_parent_id_music_folder_id_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."music_folder"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "music_folder_user_parent_idx" ON "music_folder" USING btree ("user_id","parent_id");--> statement-breakpoint
ALTER TABLE "saved_playlist" ADD CONSTRAINT "saved_playlist_folder_id_music_folder_id_fk" FOREIGN KEY ("folder_id") REFERENCES "public"."music_folder"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "watch_later" ADD CONSTRAINT "watch_later_folder_id_music_folder_id_fk" FOREIGN KEY ("folder_id") REFERENCES "public"."music_folder"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "saved_playlist_user_folder_idx" ON "saved_playlist" USING btree ("user_id","folder_id");--> statement-breakpoint
CREATE INDEX "watch_later_user_folder_idx" ON "watch_later" USING btree ("user_id","folder_id");