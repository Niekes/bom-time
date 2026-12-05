DROP TABLE "note" CASCADE;--> statement-breakpoint
ALTER TABLE "user" ADD COLUMN "locale" text DEFAULT 'de' NOT NULL;