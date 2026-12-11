CREATE TABLE "recipe" (
	"slug" text PRIMARY KEY NOT NULL,
	"de" jsonb,
	"pt" jsonb,
	"picture_asset_id" uuid,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
