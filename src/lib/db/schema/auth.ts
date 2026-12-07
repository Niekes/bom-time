import { bigint, boolean, index, integer, pgTable, text, timestamp } from "drizzle-orm/pg-core";

import { SKIP_CATEGORIES, type SkipCategory } from "@/const/skip-categories";
import { DEFAULT_LOCALE, type Locale } from "@/lib/i18n/config";
import { DEFAULT_THEME, type Theme } from "@/lib/theme";

import { timestamps } from "./columns";

// Columns follow the Better Auth core schema plus its admin plugin

export const users = pgTable("user", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  emailVerified: boolean("email_verified").notNull().default(false),
  image: text("image"),
  role: text("role").notNull().default("member"),
  banned: boolean("banned").notNull().default(false),
  banReason: text("ban_reason"),
  banExpires: timestamp("ban_expires"),
  // UI language; only PUT /api/profile/locale writes it (zod-checked), mirrored in the locale cookie
  locale: text("locale").$type<Locale>().notNull().default(DEFAULT_LOCALE),
  // System, light or dark; only PUT /api/profile/theme writes it (zod-checked), mirrored in the theme cookie
  theme: text("theme").$type<Theme>().notNull().default(DEFAULT_THEME),
  // The Skip Segment kinds Music skips for the user; only PUT /api/profile/skip-categories writes it
  skipCategories: text("skip_categories")
    .array()
    .$type<SkipCategory[]>()
    .notNull()
    .default([...SKIP_CATEGORIES]),
  // The user's own OpenWeather key (docs/adr/0020); only PUT /api/profile/weather-key writes it,
  // and it stays out of Better Auth's additionalFields so the session never carries it
  openweatherApiKey: text("openweather_api_key"),
  ...timestamps,
});

export const sessions = pgTable("session", {
  id: text("id").primaryKey(),
  userId: text("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  token: text("token").notNull().unique(),
  expiresAt: timestamp("expires_at").notNull(),
  ipAddress: text("ip_address"),
  userAgent: text("user_agent"),
  impersonatedBy: text("impersonated_by"),
  ...timestamps,
});

export const accounts = pgTable("account", {
  id: text("id").primaryKey(),
  userId: text("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  accountId: text("account_id").notNull(),
  providerId: text("provider_id").notNull(),
  accessToken: text("access_token"),
  refreshToken: text("refresh_token"),
  accessTokenExpiresAt: timestamp("access_token_expires_at"),
  refreshTokenExpiresAt: timestamp("refresh_token_expires_at"),
  scope: text("scope"),
  idToken: text("id_token"),
  password: text("password"),
  ...timestamps,
});

export const verifications = pgTable("verification", {
  id: text("id").primaryKey(),
  identifier: text("identifier").notNull(),
  value: text("value").notNull(),
  expiresAt: timestamp("expires_at").notNull(),
  ...timestamps,
});

// Shared across processes so every replica counts against the same limit
export const rateLimits = pgTable("rate_limit", {
  id: text("id").primaryKey(),
  key: text("key").notNull().unique(),
  count: integer("count").notNull(),
  lastRequest: bigint("last_request", { mode: "number" }).notNull(),
});

// Better Auth passkey plugin; a user's passkeys are their only way to sign in (ADR 0007)
export const passkeys = pgTable(
  "passkey",
  {
    id: text("id").primaryKey(),
    name: text("name"),
    publicKey: text("public_key").notNull(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    credentialID: text("credential_id").notNull().unique(),
    counter: integer("counter").notNull(),
    deviceType: text("device_type").notNull(),
    backedUp: boolean("backed_up").notNull(),
    transports: text("transports"),
    createdAt: timestamp("created_at"),
    aaguid: text("aaguid"),
  },
  // Every list, delete and sign-up check looks passkeys up by user
  (table) => [index("passkey_user_id_idx").on(table.userId)],
);

export type User = typeof users.$inferSelect;
