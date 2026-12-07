CREATE TABLE "cover" (
	"video_id" text PRIMARY KEY NOT NULL,
	"url" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
