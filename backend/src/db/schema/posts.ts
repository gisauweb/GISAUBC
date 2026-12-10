import { sql } from "drizzle-orm";
import {
  pgTable,
  integer,
  varchar,
  text,
  timestamp,
  numeric,
  serial,
  uuid,
  boolean,
  jsonb,
  index,
  uniqueIndex,
} from "drizzle-orm/pg-core";
import type {
  RegistrationAnswer,
  RegistrationQuestion,
} from "../../services/registrationRules.js";
import {
  paymentStatus,
  postStatus,
  postType,
  refundStatus,
  registrationMode,
  registrationStatus,
} from "./enums.js";

export const posts = pgTable("posts", {
  id: integer().primaryKey().generatedAlwaysAsIdentity({
    name: "posts_id_seq",
    startWith: 1,
    increment: 1,
    minValue: 1,
    maxValue: 2147483647,
    cache: 1,
  }),
  title: varchar({ length: 255 }).notNull(),
  description: text(),
  date: timestamp({ withTimezone: true }).notNull(),
  location: varchar({ length: 255 }).notNull(),
  type: postType().notNull(),
  coverImage: varchar("cover_image", { length: 512 }).notNull(),
  instagramLink: varchar("instagram_link", { length: 512 }),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
  registrationLink: varchar("registration_link", { length: 512 }),
  registrationButtonText: varchar("registration_button_text", { length: 255 })
    .default("Register Here"),
  infoLink: varchar("info_link", { length: 512 }),
  infoButtonText: varchar("info_button_text", { length: 255 }).default(
    "Info Package"
  ),
  galleryLink: varchar("gallery_link", { length: 512 }),
  status: postStatus().default("draft").notNull(),
  priceMember: numeric("price_member", { precision: 10, scale: 2 }),
  priceRegular: numeric("price_regular", { precision: 10, scale: 2 }),
  capacity: integer("capacity"),
  registrationMode: registrationMode("registration_mode")
    .default("external")
    .notNull(),
  registrationOpensAt: timestamp("registration_opens_at", {
    withTimezone: true,
  }),
  registrationClosesAt: timestamp("registration_closes_at", {
    withTimezone: true,
  }),
  registrationQuestions: jsonb("registration_questions")
    .$type<RegistrationQuestion[]>()
    .default(sql`'[]'::jsonb`)
    .notNull(),
});

export const eventRegistrations = pgTable(
  "event_registrations",
  {
    id: serial("id").primaryKey(),
    eventId: integer("event_id")
      .notNull()
      .references(() => posts.id, { onDelete: "cascade" }),
    // Stores the Supabase auth UUID directly — not a FK to profiles.id
    // since a user exists across multiple academic years.
    memberId: uuid("member_id"),
    status: registrationStatus("status").notNull().default("confirmed"),
    firstName: text("first_name").notNull().default(""),
    lastName: text("last_name").notNull().default(""),
    email: text("email"),
    isWalkIn: boolean("is_walk_in").notNull().default(false),
    studentId: text("student_id"),
    isMember: boolean("is_member").notNull().default(false),
    amountDue: numeric("amount_due", { precision: 10, scale: 2 })
      .default("0")
      .notNull(),
    paymentMethod: text("payment_method").notNull().default("free"),
    paymentStatus: paymentStatus("payment_status").notNull().default("unpaid"),
    paymentProofUrl: text("payment_proof_url"),
    paymentConfirmedBy: uuid("payment_confirmed_by"),
    paymentConfirmedAt: timestamp("payment_confirmed_at", {
      withTimezone: true,
    }),
    answers: jsonb("answers")
      .$type<RegistrationAnswer[]>()
      .default(sql`'[]'::jsonb`)
      .notNull(),
    checkedInAt: timestamp("checked_in_at", { withTimezone: true }),
    checkedInBy: uuid("checked_in_by"),
    cancelledAt: timestamp("cancelled_at", { withTimezone: true }),
    cancelledBy: uuid("cancelled_by"),
    refundStatus: refundStatus("refund_status").notNull().default("none"),
    refundRequestedAt: timestamp("refund_requested_at", {
      withTimezone: true,
    }),
    refundResolvedAt: timestamp("refund_resolved_at", { withTimezone: true }),
    refundResolvedBy: uuid("refund_resolved_by"),
    refundNote: text("refund_note"),
    confirmationEmailSentAt: timestamp("confirmation_email_sent_at", {
      withTimezone: true,
    }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    uniqueIndex("event_registrations_one_active")
      .on(table.eventId, table.memberId)
      .where(
        sql`${table.status} = 'confirmed' AND ${table.memberId} IS NOT NULL`,
      ),
    index("event_registrations_event_status").on(table.eventId, table.status),
    index("event_registrations_member").on(table.memberId),
    index("event_registrations_refund_open")
      .on(table.refundRequestedAt)
      .where(sql`${table.refundStatus} = 'requested'`),
  ],
);
