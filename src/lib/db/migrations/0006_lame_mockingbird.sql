CREATE TABLE "progress" (
	"user_id" text NOT NULL,
	"video_id" text NOT NULL,
	"position" real NOT NULL,
	"duration" real NOT NULL,
	"title" text NOT NULL,
	"author" text NOT NULL,
	"author_id" text NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "progress_user_id_video_id_pk" PRIMARY KEY("user_id","video_id")
);
--> statement-breakpoint
ALTER TABLE "progress" ADD CONSTRAINT "progress_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "progress_user_updated_idx" ON "progress" USING btree ("user_id","updated_at");