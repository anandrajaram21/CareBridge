import { index, integer, real, sqliteTable, text } from 'drizzle-orm/sqlite-core';

import { CATEGORIES, REQUEST_SOURCES, REQUEST_STATUSES, URGENCIES } from '../../shared/requests';

export const users = sqliteTable('users', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  email: text('email').notNull().unique(),
  phone: text('phone'),
  passwordHash: text('password_hash').notNull(),
  createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull(),
});

/** Opaque bearer sessions. `id` is the SHA-256 of the token; the token itself is never stored. */
export const sessions = sqliteTable(
  'sessions',
  {
    id: text('id').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull(),
    expiresAt: integer('expires_at', { mode: 'timestamp_ms' }).notNull(),
  },
  (t) => [index('sessions_user_idx').on(t.userId)],
);

export const helpRequests = sqliteTable(
  'help_requests',
  {
    id: text('id').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    /** The request in English: Whisper's translation for voice, the typed text otherwise. */
    text: text('text').notNull(),
    /** What the person said, in their own language. Null for typed or English requests. */
    transcript: text('transcript'),
    /** Whisper language code, such as `hi` or `ta`. */
    language: text('language'),
    source: text('source', { enum: REQUEST_SOURCES }).notNull(),
    category: text('category', { enum: CATEGORIES }).notNull(),
    urgency: text('urgency', { enum: URGENCIES }),
    /** Jev's probability that the request describes an emergency. */
    emergency: real('emergency'),
    /** Shown to the user when automatic sorting was skipped or failed. */
    classificationNote: text('classification_note'),
    classifiedBy: text('classified_by'),
    status: text('status', { enum: REQUEST_STATUSES }).notNull().default('open'),
    createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull(),
    updatedAt: integer('updated_at', { mode: 'timestamp_ms' }).notNull(),
  },
  (t) => [index('help_requests_user_idx').on(t.userId, t.createdAt)],
);

export type UserRow = typeof users.$inferSelect;
export type HelpRequestRow = typeof helpRequests.$inferSelect;
