/**
 * Checks that signups can't overbook or double-book under concurrency.
 * Writes a temporary event to the database and deletes it afterwards.
 * Refuses to run unless DATABASE_URL contains "localhost" or ALLOW_RACE_CHECK=1. Never point it at production.
 *
 * From the backend folder:  npx tsx scripts/raceCheck.ts
 */
import "dotenv/config";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import db from "../src/db/database.js";
import { eventRegistrations, posts } from "../src/db/schema/index.js";
import { register_for_event } from "../src/services/registration.js";

if (!process.env.DATABASE_URL?.includes("localhost") && process.env.ALLOW_RACE_CHECK !== "1") {
  console.error("Refusing to run: DATABASE_URL is not localhost. Set ALLOW_RACE_CHECK=1 to override.");
  process.exit(1);
}

const CAPACITY = 5;
const [event] = await db
  .insert(posts)
  .values({
    title: "Race check (temporary)",
    date: new Date(Date.now() + 7 * 864e5),
    location: "Nowhere",
    type: "event",
    coverImage: "https://example.com/x.png",
    status: "published",
    registrationMode: "internal",
    capacity: CAPACITY,
  })
  .returning();
if (!event) throw new Error("Failed to insert event");

const call = (userId: string) =>
  register_for_event({
    userId,
    email: `${userId}@example.com`,
    eventId: event.id,
    firstName: "Race",
    lastName: "Check",
    studentId: null,
    paymentMethod: null,
    paymentProofUrl: null,
    answers: {},
  });

const reasons = (rs: PromiseSettledResult<unknown>[]) =>
  rs.flatMap((r) => (r.status === "rejected" ? [String(r.reason?.message)] : []));

try {
  const sameUser = randomUUID();
  const results = await Promise.allSettled([
    ...Array.from({ length: 20 }, () => call(randomUUID())),
    ...Array.from({ length: 5 }, () => call(sameUser)),
  ]);
  const same = results.slice(20);

  const confirmed = await db
    .select({ memberId: eventRegistrations.memberId })
    .from(eventRegistrations)
    .where(eq(eventRegistrations.eventId, event.id));
  const full = reasons(results).filter((m) => m === "EVENT_FULL").length;
  const dupes = reasons(same).filter((m) => m === "ALREADY_REGISTERED").length;
  const sameWins = same.filter((r) => r.status === "fulfilled").length;
  const otherErrors = reasons(results).filter((m) => m !== "EVENT_FULL" && m !== "ALREADY_REGISTERED");

  console.log({ confirmed: confirmed.length, eventFull: full, sameWins, alreadyRegistered: dupes, otherErrors });

  assert.equal(otherErrors.length, 0, `unexpected errors: ${otherErrors.join(", ")}`);
  assert.equal(confirmed.length, CAPACITY, "exactly capacity confirmed rows");
  assert.ok(full >= 15, "at least 15 EVENT_FULL rejections");
  assert.ok(sameWins <= 1, "same user wins at most once");
  const sameBad = reasons(same).filter((m) => m !== "ALREADY_REGISTERED" && m !== "EVENT_FULL");
  assert.equal(sameBad.length, 0, `same-user rejections must be ALREADY_REGISTERED/EVENT_FULL: ${sameBad.join(", ")}`);
  assert.ok(
    confirmed.filter((c) => c.memberId === sameUser).length <= 1,
    "same user has at most one row",
  );
  console.log("OK");
} catch (e) {
  console.error(e);
  process.exitCode = 1;
} finally {
  await db.delete(posts).where(eq(posts.id, event.id));
  process.exit();
}
