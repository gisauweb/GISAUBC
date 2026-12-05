import type { InferSelectModel } from "drizzle-orm";
import {
	and,
	asc,
	count,
	desc,
	eq,
	getTableColumns,
	inArray,
	ne,
	or,
	sql,
} from "drizzle-orm";
import db from "../db/database.js";
import { eventRegistrations, posts, profiles } from "../db/schema/index.js";
import { getCurrentAcademicYear } from "./academicYear.js";
import { isUniqueViolation } from "./dbErrors.js";
import { decidePrice, isMembersOnly } from "./eventPricing.js";
import { isOwnProofUrl } from "./paymentProof.js";
import {
	cancelOutcome,
	needsRefund,
	registrationWindowState,
	validateAnswers,
	type RegistrationQuestion,
	type WindowState,
} from "./registrationRules.js";

export type EventRegistration = InferSelectModel<typeof eventRegistrations>;

export type RegistrationWithEvent = Pick<
	EventRegistration,
	| "id"
	| "eventId"
	| "status"
	| "amountDue"
	| "paymentMethod"
	| "paymentStatus"
	| "paymentProofUrl"
	| "refundStatus"
	| "refundNote"
	| "createdAt"
> & {
	event: Pick<
		InferSelectModel<typeof posts>,
		"id" | "title" | "date" | "location" | "coverImage"
	>;
};

export type AdminRegistrationRow = EventRegistration & {
	liveIsMember: boolean;
	liveMembershipUnpaid: boolean;
};

export type AdminRefundRow = Pick<
	EventRegistration,
	| "id"
	| "eventId"
	| "firstName"
	| "lastName"
	| "email"
	| "amountDue"
	| "paymentMethod"
	| "paymentStatus"
	| "paymentProofUrl"
	| "cancelledAt"
	| "refundStatus"
	| "refundRequestedAt"
	| "refundResolvedAt"
	| "refundResolvedBy"
	| "refundNote"
> & {
	eventTitle: string;
	eventDate: Date;
	resolvedByName: string | null;
};

export type AdminPatch = {
	paymentStatus?: "unpaid" | "paid_interac" | "paid_cash";
	amountDue?: string;
	checkedIn?: boolean;
	status?: "confirmed" | "cancelled";
	refund?: { action: "refunded" | "declined" | "reopen"; note?: string };
};

// Errors are thrown as Error(CODE); INVALID_ANSWERS also carries `details` (the error list).
function fail(code: string, details?: unknown): never {
	throw Object.assign(new Error(code), details === undefined ? {} : { details });
}

// Reads work on db or a transaction.
type Reader = Pick<typeof db, "select">;

const cleanName = (v: unknown): string => {
	const s = typeof v === "string" ? v.trim() : "";
	if (s.length < 1 || s.length > 100) fail("INVALID_NAME");
	return s;
};

const cleanStudentId = (v: unknown): string | null => {
	const s = typeof v === "string" ? v.trim() : "";
	if (!s) return null;
	if (!/^\d{8}$/.test(s)) fail("INVALID_STUDENT_ID");
	return s;
};

const dollars = (cents: number): string => (cents / 100).toFixed(2);

const confirmedCount = async (ex: Reader, eventId: number): Promise<number> => {
	const [row] = await ex
		.select({ n: count() })
		.from(eventRegistrations)
		.where(
			and(
				eq(eventRegistrations.eventId, eventId),
				eq(eventRegistrations.status, "confirmed"),
			),
		);
	return row?.n ?? 0;
};

export type MembershipSnapshot = {
	isMember: boolean;
	hasCurrentProfile: boolean;
	profile: {
		firstName: string;
		lastName: string;
		studentId: string;
		email: string;
	} | null;
};

export const get_membership = async (
	userId: string,
	ex: Reader = db,
): Promise<MembershipSnapshot> => {
	const [p] = await ex
		.select({
			hasPayed: profiles.hasPayed,
			firstName: profiles.firstName,
			lastName: profiles.lastName,
			studentId: profiles.studentId,
			email: profiles.email,
		})
		.from(profiles)
		.where(
			and(
				eq(profiles.userId, userId),
				eq(profiles.academicYear, getCurrentAcademicYear()),
			),
		)
		.limit(1);

	return {
		isMember: p?.hasPayed === true,
		hasCurrentProfile: !!p,
		profile: p
			? {
					firstName: p.firstName,
					lastName: p.lastName,
					studentId: p.studentId,
					email: p.email,
				}
			: null,
	};
};

export type Quote = {
	eventId: number;
	windowState: WindowState;
	membersOnly: boolean;
	isMember: boolean;
	membershipUnpaid: boolean;
	amountCents: number | null;
	capacity: number | null;
	spotsLeft: number | null;
	questions: RegistrationQuestion[];
	existingRegistration: EventRegistration | null;
};

export const get_quote = async (
	userId: string,
	eventId: number,
): Promise<Quote> => {
	const [post] = await db
		.select()
		.from(posts)
		.where(and(eq(posts.id, eventId), eq(posts.status, "published")))
		.limit(1);
	if (!post) fail("EVENT_NOT_FOUND");

	const m = await get_membership(userId);
	const price = decidePrice(post, m.isMember);
	const [existing] = await db
		.select()
		.from(eventRegistrations)
		.where(
			and(
				eq(eventRegistrations.eventId, eventId),
				eq(eventRegistrations.memberId, userId),
				eq(eventRegistrations.status, "confirmed"),
			),
		)
		.limit(1);

	const taken = post.capacity === null ? 0 : await confirmedCount(db, eventId);

	return {
		eventId,
		windowState: registrationWindowState(post, new Date()),
		membersOnly: isMembersOnly(post),
		isMember: m.isMember,
		membershipUnpaid: m.hasCurrentProfile && !m.isMember,
		amountCents: price.ok ? price.amountCents : null,
		capacity: post.capacity,
		spotsLeft:
			post.capacity === null ? null : Math.max(0, post.capacity - taken),
		questions: post.registrationQuestions,
		existingRegistration: existing ?? null,
	};
};

export type RegisterInput = {
	userId: string;
	email: string;
	eventId: number;
	firstName: string;
	lastName: string;
	studentId: string | null;
	paymentMethod: "interac" | "cash" | null;
	paymentProofUrl: string | null;
	answers: unknown;
};

export const register_for_event = async (
	input: RegisterInput,
): Promise<EventRegistration> => {
	try {
		return await db.transaction(async (tx) => {
			// Row lock serialises signups per event so the last spot can't be double-booked.
			const [post] = await tx
				.select()
				.from(posts)
				.where(eq(posts.id, input.eventId))
				.for("update");
			if (!post) fail("EVENT_NOT_FOUND");

			const window = registrationWindowState(post, new Date());
			if (window !== "open") fail(window.toUpperCase());

			const m = await get_membership(input.userId, tx);
			const price = decidePrice(post, m.isMember);
			if (!price.ok) fail("MEMBER_ONLY");

			const v = validateAnswers(post.registrationQuestions, input.answers);
			if (!v.ok) fail("INVALID_ANSWERS", v.errors);

			let method: "interac" | "cash" | "free";
			let proof: string | null = null;
			if (price.amountCents === 0) {
				method = "free";
			} else {
				if (input.paymentMethod !== "interac" && input.paymentMethod !== "cash") {
					fail("PAYMENT_METHOD_REQUIRED");
				}
				method = input.paymentMethod;
				if (method === "interac") {
					if (!isOwnProofUrl(input.paymentProofUrl, input.userId, process.env.SUPABASE_URL!)) {
						fail("INVALID_PROOF");
					}
					proof = input.paymentProofUrl;
				} else if (input.paymentProofUrl) {
					fail("INVALID_PROOF");
				}
			}

			const [dup] = await tx
				.select({ id: eventRegistrations.id })
				.from(eventRegistrations)
				.where(
					and(
						eq(eventRegistrations.eventId, input.eventId),
						eq(eventRegistrations.memberId, input.userId),
						eq(eventRegistrations.status, "confirmed"),
					),
				)
				.limit(1);
			if (dup) fail("ALREADY_REGISTERED");

			if (post.capacity !== null) {
				if ((await confirmedCount(tx, input.eventId)) >= post.capacity) {
					fail("EVENT_FULL");
				}
			}

			// Members' details come from their profile, never the request body.
			const who = m.isMember && m.profile
				? m.profile
				: {
						firstName: cleanName(input.firstName),
						lastName: cleanName(input.lastName),
						studentId: cleanStudentId(input.studentId),
					};

			const [reg] = await tx
				.insert(eventRegistrations)
				.values({
					eventId: input.eventId,
					memberId: input.userId,
					firstName: who.firstName,
					lastName: who.lastName,
					studentId: who.studentId,
					email: input.email,
					isMember: m.isMember,
					amountDue: dollars(price.amountCents),
					paymentMethod: method,
					paymentStatus: "unpaid",
					paymentProofUrl: proof,
					answers: v.answers,
				})
				.returning();
			if (!reg) throw new Error("Failed to insert registration");
			return reg;
		});
	} catch (e) {
		if (isUniqueViolation(e)) fail("ALREADY_REGISTERED");
		throw e;
	}
};

export const cancel_registration = async (
	userId: string,
	eventId: number,
): Promise<{ registration: EventRegistration; refundNeeded: boolean }> => {
	const [row] = await db
		.select({ reg: eventRegistrations, eventDate: posts.date })
		.from(eventRegistrations)
		.innerJoin(posts, eq(posts.id, eventRegistrations.eventId))
		.where(
			and(
				eq(eventRegistrations.memberId, userId),
				eq(eventRegistrations.eventId, eventId),
				eq(eventRegistrations.status, "confirmed"),
			),
		)
		.limit(1);
	if (!row) fail("REGISTRATION_NOT_FOUND");

	const outcome = cancelOutcome(row.reg, row.eventDate, new Date());
	if (!outcome.ok) fail(outcome.error === "NOT_ACTIVE" ? "REGISTRATION_NOT_FOUND" : outcome.error);

	const now = new Date();
	const [registration] = await db
		.update(eventRegistrations)
		.set({
			status: "cancelled",
			cancelledAt: now,
			cancelledBy: userId,
			updatedAt: now,
			...(outcome.refundNeeded && {
				refundStatus: "requested" as const,
				refundRequestedAt: now,
			}),
		})
		.where(
			and(
				eq(eventRegistrations.id, row.reg.id),
				eq(eventRegistrations.status, "confirmed"),
			),
		)
		.returning();
	if (!registration) fail("REGISTRATION_NOT_FOUND");
	return { registration, refundNeeded: outcome.refundNeeded };
};

export const get_user_registrations = async (
	userId: string,
): Promise<RegistrationWithEvent[]> => {
	const r = eventRegistrations;
	const rows = await db
		.select({
			id: r.id,
			eventId: r.eventId,
			status: r.status,
			amountDue: r.amountDue,
			paymentMethod: r.paymentMethod,
			paymentStatus: r.paymentStatus,
			paymentProofUrl: r.paymentProofUrl,
			refundStatus: r.refundStatus,
			refundNote: r.refundNote,
			createdAt: r.createdAt,
			event: {
				id: posts.id,
				title: posts.title,
				date: posts.date,
				location: posts.location,
				coverImage: posts.coverImage,
			},
		})
		.from(r)
		.innerJoin(posts, eq(r.eventId, posts.id))
		.where(
			and(
				eq(r.memberId, userId),
				or(eq(r.status, "confirmed"), ne(r.refundStatus, "none")),
			),
		)
		.orderBy(desc(posts.date));

	// The note is the organiser's reason, shown to the user only when a refund was declined.
	return rows.map((x) => ({
		...x,
		refundNote: x.refundStatus === "declined" ? x.refundNote : null,
	}));
};

export const get_event_registrations = async (
	eventId: number,
	opts: { includeCancelled: boolean },
): Promise<AdminRegistrationRow[]> => {
	const r = eventRegistrations;
	return await db
		.select({
			...getTableColumns(r),
			liveIsMember: sql<boolean>`coalesce(${profiles.hasPayed}, false)`,
			liveMembershipUnpaid: sql<boolean>`(${profiles.id} is not null and not ${profiles.hasPayed})`,
		})
		.from(r)
		.leftJoin(
			profiles,
			and(
				eq(profiles.userId, r.memberId),
				eq(profiles.academicYear, getCurrentAcademicYear()),
			),
		)
		.where(
			and(
				eq(r.eventId, eventId),
				// Cancelled rows with a pending refund stay visible to organisers.
				opts.includeCancelled
					? undefined
					: or(eq(r.status, "confirmed"), eq(r.refundStatus, "requested")),
			),
		)
		.orderBy(asc(r.lastName), asc(r.firstName));
};

export const get_refunds = async (
	status: "requested" | "refunded" | "declined" | "all",
): Promise<AdminRefundRow[]> => {
	const r = eventRegistrations;
	return await db
		.select({
			id: r.id,
			eventId: r.eventId,
			firstName: r.firstName,
			lastName: r.lastName,
			email: r.email,
			amountDue: r.amountDue,
			paymentMethod: r.paymentMethod,
			paymentStatus: r.paymentStatus,
			paymentProofUrl: r.paymentProofUrl,
			cancelledAt: r.cancelledAt,
			refundStatus: r.refundStatus,
			refundRequestedAt: r.refundRequestedAt,
			refundResolvedAt: r.refundResolvedAt,
			refundResolvedBy: r.refundResolvedBy,
			refundNote: r.refundNote,
			eventTitle: posts.title,
			eventDate: posts.date,
			resolvedByName: sql<string | null>`${profiles.firstName} || ' ' || ${profiles.lastName}`,
		})
		.from(r)
		.innerJoin(posts, eq(posts.id, r.eventId))
		.leftJoin(
			profiles,
			and(
				eq(profiles.userId, r.refundResolvedBy),
				eq(profiles.academicYear, getCurrentAcademicYear()),
			),
		)
		.where(status === "all" ? ne(r.refundStatus, "none") : eq(r.refundStatus, status))
		// Open requests: oldest first. Resolved ones: newest first.
		.orderBy(
			sql`(${r.refundStatus} <> 'requested')`,
			asc(sql`case when ${r.refundStatus} = 'requested' then ${r.refundRequestedAt} end`),
			desc(sql`coalesce(${r.refundResolvedAt}, ${r.cancelledAt})`),
		);
};

export const get_counts_for_events = async (
	eventIds: number[],
): Promise<Map<number, number>> => {
	if (eventIds.length === 0) return new Map();
	const rows = await db
		.select({ eventId: eventRegistrations.eventId, n: count() })
		.from(eventRegistrations)
		.where(
			and(
				eq(eventRegistrations.status, "confirmed"),
				inArray(eventRegistrations.eventId, eventIds),
			),
		)
		.groupBy(eventRegistrations.eventId);
	return new Map(rows.map((x) => [x.eventId, x.n]));
};

export const admin_update_registration = async (
	adminId: string,
	id: number,
	patch: AdminPatch,
): Promise<EventRegistration> => {
	try {
		return await db.transaction(async (tx) => {
			const [row] = await tx
				.select()
				.from(eventRegistrations)
				.where(eq(eventRegistrations.id, id))
				.for("update");
			if (!row) fail("REGISTRATION_NOT_FOUND");

			const now = new Date();
			const set: Partial<EventRegistration> = { updatedAt: now };

			if (
				row.status === "cancelled" &&
				(patch.paymentStatus !== undefined || patch.checkedIn !== undefined || patch.amountDue !== undefined)
			) {
				fail("NOT_ACTIVE");
			}

			if (patch.paymentStatus !== undefined) {
				set.paymentStatus = patch.paymentStatus;
				const paid = patch.paymentStatus !== "unpaid";
				set.paymentConfirmedBy = paid ? adminId : null;
				set.paymentConfirmedAt = paid ? now : null;
			}
			if (patch.amountDue !== undefined) {
				if (!/^\d{1,8}(\.\d{1,2})?$/.test(patch.amountDue)) fail("INVALID_AMOUNT");
				set.amountDue = patch.amountDue;
			}
			if (patch.checkedIn !== undefined) {
				set.checkedInAt = patch.checkedIn ? now : null;
				set.checkedInBy = patch.checkedIn ? adminId : null;
			}

			if (patch.status === "cancelled" && row.status === "confirmed") {
				set.status = "cancelled";
				set.cancelledAt = now;
				set.cancelledBy = adminId;
				// Judge the refund on the values this same patch leaves behind.
				if (row.refundStatus === "none" && needsRefund({ ...row, ...set })) {
					set.refundStatus = "requested";
					set.refundRequestedAt = now;
				}
			}

			if (patch.status === "confirmed" && row.status === "cancelled") {
				if (row.refundStatus !== "none" && row.refundStatus !== "requested") {
					fail("REFUND_ALREADY_RESOLVED");
				}
				// Lock the event so the capacity check can't race another signup.
				const [post] = await tx
					.select({ capacity: posts.capacity })
					.from(posts)
					.where(eq(posts.id, row.eventId))
					.for("update");
				if (post?.capacity != null && (await confirmedCount(tx, row.eventId)) >= post.capacity) {
					fail("EVENT_FULL");
				}
				set.status = "confirmed";
				set.cancelledAt = null;
				set.cancelledBy = null;
				set.refundStatus = "none";
				set.refundRequestedAt = null;
			}

			if (patch.refund) {
				if (row.status !== "cancelled" || row.refundStatus === "none") {
					fail("REFUND_NOT_APPLICABLE");
				}
				const { action } = patch.refund;
				const note = patch.refund.note?.trim() ?? "";
				if (note.length > 500) fail("REFUND_NOTE_TOO_LONG");
				if (action === "reopen") {
					set.refundStatus = "requested";
					set.refundResolvedAt = null;
					set.refundResolvedBy = null;
					set.refundNote = null;
					if (row.paymentStatus === "refunded") {
						set.paymentStatus = !row.paymentConfirmedAt
							? "unpaid"
							: row.paymentMethod === "cash"
								? "paid_cash"
								: "paid_interac";
					}
				} else {
					if (action === "declined" && !note) fail("REFUND_NOTE_REQUIRED");
					set.refundStatus = action;
					set.refundResolvedAt = now;
					set.refundResolvedBy = adminId;
					set.refundNote = note || null;
					if (action === "refunded") set.paymentStatus = "refunded";
				}
			}

			const [updated] = await tx
				.update(eventRegistrations)
				.set(set)
				.where(eq(eventRegistrations.id, id))
				.returning();
			if (!updated) fail("REGISTRATION_NOT_FOUND");
			return updated;
		});
	} catch (e) {
		if (isUniqueViolation(e)) fail("ALREADY_REGISTERED");
		throw e;
	}
};

export type WalkInInput =
	| {
			kind: "member";
			eventId: number;
			memberUserId: string;
			paymentMethod: "free" | "cash" | "interac";
			paid: boolean;
	  }
	| {
			kind: "guest";
			eventId: number;
			firstName: string;
			lastName: string;
			email?: string;
			studentId?: string;
			paymentMethod: "free" | "cash" | "interac";
			paid: boolean;
			allowMembersOnly?: boolean;
	  };

export const add_walk_in = async (
	adminId: string,
	input: WalkInInput,
): Promise<EventRegistration> => {
	const [post] = await db
		.select()
		.from(posts)
		.where(eq(posts.id, input.eventId))
		.limit(1);
	if (!post) fail("EVENT_NOT_FOUND");

	let who: {
		memberId: string | null;
		firstName: string;
		lastName: string;
		email: string | null;
		studentId: string | null;
		isMember: boolean;
	};
	let cents: number;

	if (input.kind === "member") {
		const [p] = await db
			.select()
			.from(profiles)
			.where(
				and(
					eq(profiles.userId, input.memberUserId),
					eq(profiles.academicYear, getCurrentAcademicYear()),
				),
			)
			.limit(1);
		if (!p) fail("MEMBER_NOT_FOUND");
		const price = decidePrice(post, p.hasPayed);
		if (!price.ok) fail("MEMBER_ONLY");
		cents = price.amountCents;
		who = {
			memberId: input.memberUserId,
			firstName: p.firstName,
			lastName: p.lastName,
			email: p.email,
			studentId: p.studentId,
			isMember: p.hasPayed,
		};
	} else {
		const firstName = cleanName(input.firstName);
		const lastName = cleanName(input.lastName);
		const studentId = cleanStudentId(input.studentId);
		const price = decidePrice(post, false);
		if (price.ok) {
			cents = price.amountCents;
		} else if (input.allowMembersOnly) {
			const asMember = decidePrice(post, true);
			cents = asMember.ok ? asMember.amountCents : 0;
		} else {
			fail("MEMBER_ONLY");
		}
		// Guests are never linked to an account.
		who = {
			memberId: null,
			firstName,
			lastName,
			email: input.email?.trim().toLowerCase() || null,
			studentId,
			isMember: false,
		};
	}

	if (cents > 0 && input.paymentMethod === "free") fail("PAYMENT_METHOD_REQUIRED");
	const paidNow = input.paid && cents > 0;
	const now = new Date();

	try {
		const [reg] = await db
			.insert(eventRegistrations)
			.values({
				eventId: input.eventId,
				...who,
				isWalkIn: true,
				amountDue: dollars(cents),
				paymentMethod: cents === 0 ? "free" : input.paymentMethod,
				paymentStatus: paidNow
					? input.paymentMethod === "interac"
						? "paid_interac"
						: "paid_cash"
					: "unpaid",
				paymentConfirmedBy: paidNow ? adminId : null,
				paymentConfirmedAt: paidNow ? now : null,
				checkedInAt: now,
				checkedInBy: adminId,
			})
			.returning();
		if (!reg) throw new Error("Failed to insert registration");
		return reg;
	} catch (e) {
		if (isUniqueViolation(e)) fail("ALREADY_REGISTERED");
		throw e;
	}
};

export const get_registration_with_event = async (id: number) => {
	const [row] = await db
		.select({
			reg: eventRegistrations,
			event: { title: posts.title, date: posts.date, location: posts.location },
		})
		.from(eventRegistrations)
		.innerJoin(posts, eq(posts.id, eventRegistrations.eventId))
		.where(eq(eventRegistrations.id, id))
		.limit(1);
	return row ?? null;
};

export const mark_confirmation_sent = async (id: number): Promise<void> => {
	await db
		.update(eventRegistrations)
		.set({ confirmationEmailSentAt: new Date() })
		.where(eq(eventRegistrations.id, id));
};
