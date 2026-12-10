CREATE TYPE "public"."registration_mode" AS ENUM('none', 'external', 'internal');
CREATE TYPE "public"."refund_status" AS ENUM('none', 'requested', 'refunded', 'declined');

ALTER TABLE "posts" ADD COLUMN "registration_mode" "registration_mode" DEFAULT 'external' NOT NULL;
ALTER TABLE "posts" ADD COLUMN "registration_opens_at" timestamp with time zone;
ALTER TABLE "posts" ADD COLUMN "registration_closes_at" timestamp with time zone;
ALTER TABLE "posts" ADD COLUMN "registration_questions" jsonb DEFAULT '[]'::jsonb NOT NULL;

-- member_id becomes nullable for non-member walk-ins who have no account (W1)
ALTER TABLE "event_registrations" ALTER COLUMN "member_id" DROP NOT NULL;
ALTER TABLE "event_registrations" DROP COLUMN IF EXISTS "payment_intent_id";
ALTER TABLE "event_registrations"
  ADD COLUMN "first_name" text DEFAULT '' NOT NULL,
  ADD COLUMN "last_name" text DEFAULT '' NOT NULL,
  -- nullable: non-member walk-ins may give no email; online signups always set it from the JWT
  ADD COLUMN "email" text,
  ADD COLUMN "is_walk_in" boolean DEFAULT false NOT NULL,
  ADD COLUMN "student_id" text,
  ADD COLUMN "is_member" boolean DEFAULT false NOT NULL,
  ADD COLUMN "amount_due" numeric(10, 2) DEFAULT '0' NOT NULL,
  ADD COLUMN "payment_method" text DEFAULT 'free' NOT NULL
    CHECK ("payment_method" IN ('free', 'interac', 'cash')),
  ADD COLUMN "payment_status" "payment_status" DEFAULT 'unpaid' NOT NULL,
  ADD COLUMN "payment_proof_url" text,
  ADD COLUMN "payment_confirmed_by" uuid,
  ADD COLUMN "payment_confirmed_at" timestamp with time zone,
  ADD COLUMN "answers" jsonb DEFAULT '[]'::jsonb NOT NULL,
  ADD COLUMN "checked_in_at" timestamp with time zone,
  ADD COLUMN "checked_in_by" uuid,
  ADD COLUMN "cancelled_at" timestamp with time zone,
  ADD COLUMN "cancelled_by" uuid,                       -- the user themselves or an admin
  -- C1: refund tracking; rows are never deleted
  ADD COLUMN "refund_status" "refund_status" DEFAULT 'none' NOT NULL,
  ADD COLUMN "refund_requested_at" timestamp with time zone,
  ADD COLUMN "refund_resolved_at" timestamp with time zone,
  ADD COLUMN "refund_resolved_by" uuid,
  ADD COLUMN "refund_note" text,
  ADD COLUMN "confirmation_email_sent_at" timestamp with time zone,
  ADD COLUMN "updated_at" timestamp with time zone DEFAULT now() NOT NULL;

-- R1: one active signup per person per event; also blocks double-click duplicates
CREATE UNIQUE INDEX "event_registrations_one_active"
  ON "event_registrations" ("event_id", "member_id")
  WHERE "status" = 'confirmed' AND "member_id" IS NOT NULL;

CREATE INDEX "event_registrations_event_status" ON "event_registrations" ("event_id", "status");
CREATE INDEX "event_registrations_member" ON "event_registrations" ("member_id");
CREATE INDEX "event_registrations_refund_open" ON "event_registrations" ("refund_requested_at")
  WHERE "refund_status" = 'requested';
