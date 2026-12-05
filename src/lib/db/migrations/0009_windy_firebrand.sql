CREATE TABLE "watch_later" (
	"user_id" text NOT NULL,
	"video_id" text NOT NULL,
	"title" text NOT NULL,
	"author" text NOT NULL,
	"author_id" text NOT NULL,
	"length_seconds" integer NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "watch_later_user_id_video_id_pk" PRIMARY KEY("user_id","video_id")
);
--> statement-breakpoint
ALTER TABLE "watch_later" ADD CONSTRAINT "watch_later_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;