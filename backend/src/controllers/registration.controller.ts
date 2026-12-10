import type { Request, Response } from "express";
import type { PaymentMethod } from "../emails/eventRegistrationHtml.js";
import { sendEventCancellationEmail, sendEventRegistrationEmail } from "../services/mail.js";
import * as RegistrationService from "../services/registration.js";
import type { AdminPatch, EventRegistration, WalkInInput } from "../services/registration.js";
import { parseId, toHttpError } from "./registrationErrors.js";

type Event = { title: string; date: Date; location: string };

const fail = (res: Response, err: unknown, label: string) => {
	const { status, body } = toHttpError(err);
	if (status === 500) console.error(`${label} error:`, err);
	return res.status(status).json(body);
};

const failCode = (res: Response, code = "BAD_REQUEST") => fail(res, new Error(code), "");

const str = (v: unknown): v is string => typeof v === "string";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const optStr = (v: unknown) => v === undefined || v === null || str(v);

const confirmationEmail = (reg: EventRegistration, ev: Event) =>
	sendEventRegistrationEmail({
		to: reg.email!,
		firstName: reg.firstName,
		eventTitle: ev.title,
		eventDate: ev.date,
		location: ev.location,
		amountDue: reg.amountDue,
		paymentMethod: reg.paymentMethod as PaymentMethod,
	});

export async function getMyRegistrations(req: Request, res: Response) {
	try {
		return res.json(await RegistrationService.get_user_registrations(req.user!.sub));
	} catch (e) {
		return fail(res, e, "getMyRegistrations");
	}
}

export async function getQuote(req: Request, res: Response) {
	const eventId = parseId(req.params.eventId);
	if (!eventId) return failCode(res);
	try {
		return res.json(await RegistrationService.get_quote(req.user!.sub, eventId));
	} catch (e) {
		return fail(res, e, "getQuote");
	}
}

export async function registerForEvent(req: Request, res: Response) {
	const email = req.user!.email;
	const b = req.body ?? {};
	const eventId = parseId(b.eventId);
	if (!eventId || !email) return failCode(res);
	if (!["firstName", "lastName", "studentId", "paymentProofUrl"].every((k) => optStr(b[k]))) {
		return failCode(res);
	}

	let registration: EventRegistration;
	try {
		registration = await RegistrationService.register_for_event({
			userId: req.user!.sub,
			email,
			eventId,
			firstName: b.firstName ?? "",
			lastName: b.lastName ?? "",
			studentId: b.studentId ?? null,
			paymentMethod: b.paymentMethod ?? null,
			paymentProofUrl: b.paymentProofUrl ?? null,
			answers: b.answers ?? {},
		});
	} catch (e) {
		return fail(res, e, "registerForEvent");
	}

	// Awaited: Vercel can freeze the function once the response is sent.
	try {
		const row = await RegistrationService.get_registration_with_event(registration.id);
		if (row && (await confirmationEmail(registration, row.event))) {
			await RegistrationService.mark_confirmation_sent(registration.id);
		}
	} catch (e) {
		console.error("registerForEvent confirmation email failed:", e);
	}
	return res.status(201).json(registration);
}

export async function cancelRegistration(req: Request, res: Response) {
	const eventId = parseId(req.params.eventId);
	if (!eventId) return failCode(res);

	let result: Awaited<ReturnType<typeof RegistrationService.cancel_registration>>;
	try {
		result = await RegistrationService.cancel_registration(req.user!.sub, eventId);
	} catch (e) {
		return fail(res, e, "cancelRegistration");
	}

	const { registration, refundNeeded } = result;
	try {
		const row = registration.email
			? await RegistrationService.get_registration_with_event(registration.id)
			: null;
		if (row) {
			await sendEventCancellationEmail({
				to: registration.email!,
				firstName: registration.firstName,
				eventTitle: row.event.title,
				eventDate: row.event.date,
				amountDue: registration.amountDue,
				refundNeeded,
			});
		}
	} catch (e) {
		console.error("cancelRegistration email failed:", e);
	}
	return res.json({ registration, refundNeeded });
}

export async function getEventRegistrations(req: Request, res: Response) {
	const eventId = parseId(req.params.eventId);
	if (!eventId) return failCode(res);
	try {
		return res.json(
			await RegistrationService.get_event_registrations(eventId, {
				includeCancelled: req.query.includeCancelled === "1",
			}),
		);
	} catch (e) {
		return fail(res, e, "getEventRegistrations");
	}
}

const REFUND_FILTERS = ["requested", "refunded", "declined", "all"] as const;

export async function getRefunds(req: Request, res: Response) {
	const status = req.query.status ?? "requested";
	const filter = REFUND_FILTERS.find((s) => s === status);
	if (!filter) return failCode(res);
	try {
		return res.json(await RegistrationService.get_refunds(filter));
	} catch (e) {
		return fail(res, e, "getRefunds");
	}
}

const PAYMENT_STATUSES = ["unpaid", "paid_interac", "paid_cash"] as const;
const REFUND_ACTIONS = ["refunded", "declined", "reopen"] as const;

const parsePatch = (b: any): AdminPatch | null => {
	const patch: AdminPatch = {};
	if (b.paymentStatus !== undefined) {
		if (!PAYMENT_STATUSES.includes(b.paymentStatus)) return null;
		patch.paymentStatus = b.paymentStatus;
	}
	if (b.amountDue !== undefined) {
		if (!str(b.amountDue) && typeof b.amountDue !== "number") return null;
		patch.amountDue = String(b.amountDue);
	}
	if (b.checkedIn !== undefined) {
		if (typeof b.checkedIn !== "boolean") return null;
		patch.checkedIn = b.checkedIn;
	}
	if (b.status !== undefined) {
		if (b.status !== "confirmed" && b.status !== "cancelled") return null;
		patch.status = b.status;
	}
	if (b.refund !== undefined) {
		const r = b.refund;
		if (!r || !REFUND_ACTIONS.includes(r.action) || !optStr(r.note)) return null;
		patch.refund = { action: r.action, ...(str(r.note) && { note: r.note }) };
	}
	return Object.keys(patch).length ? patch : null;
};

export async function adminUpdateRegistration(req: Request, res: Response) {
	const id = parseId(req.params.id);
	const patch = parsePatch(req.body ?? {});
	if (!id || !patch) return failCode(res);
	let updated: EventRegistration;
	let wasConfirmed = false;
	try {
		wasConfirmed = (await RegistrationService.get_registration_with_event(id))?.reg.status === "confirmed";
		updated = await RegistrationService.admin_update_registration(req.user!.sub, id, patch);
	} catch (e) {
		return fail(res, e, "adminUpdateRegistration");
	}

	// Awaited: Vercel can freeze the function once the response is sent.
	if (wasConfirmed && updated.status === "cancelled" && updated.email) {
		try {
			const row = await RegistrationService.get_registration_with_event(id);
			if (row) {
				await sendEventCancellationEmail({
					to: updated.email,
					firstName: updated.firstName,
					eventTitle: row.event.title,
					eventDate: row.event.date,
					amountDue: updated.amountDue,
					refundNeeded: updated.refundStatus !== "none",
				});
			}
		} catch (e) {
			console.error("adminUpdateRegistration cancellation email failed:", e);
		}
	}
	return res.json(updated);
}

const WALK_IN_METHODS = ["free", "cash", "interac"] as const;

const parseWalkIn = (b: any): WalkInInput | null => {
	const eventId = parseId(b.eventId);
	if (!eventId || !WALK_IN_METHODS.includes(b.paymentMethod) || typeof b.paid !== "boolean") {
		return null;
	}
	const base = { eventId, paymentMethod: b.paymentMethod, paid: b.paid };
	if (b.kind === "member") {
		return str(b.memberUserId) && UUID.test(b.memberUserId) ? { kind: "member", ...base, memberUserId: b.memberUserId } : null;
	}
	if (b.kind === "guest") {
		if (!str(b.firstName) || !str(b.lastName) || !optStr(b.email) || !optStr(b.studentId)) {
			return null;
		}
		if (str(b.email) && b.email.trim() && !EMAIL.test(b.email.trim())) return null;
		return {
			kind: "guest",
			...base,
			firstName: b.firstName,
			lastName: b.lastName,
			...(str(b.email) && { email: b.email }),
			...(str(b.studentId) && { studentId: b.studentId }),
			...(b.allowMembersOnly === true && { allowMembersOnly: true }),
		};
	}
	return null;
};

// No email for walk-ins: they're at the door and guests may have none.
export async function addWalkIn(req: Request, res: Response) {
	const input = parseWalkIn(req.body ?? {});
	if (!input) return failCode(res);
	try {
		const reg = await RegistrationService.add_walk_in(req.user!.sub, input);
		return res.status(201).json(reg);
	} catch (e) {
		return fail(res, e, "addWalkIn");
	}
}

export async function resendConfirmation(req: Request, res: Response) {
	const id = parseId(req.params.id);
	if (!id) return failCode(res);
	try {
		const row = await RegistrationService.get_registration_with_event(id);
		if (!row) return failCode(res, "REGISTRATION_NOT_FOUND");
		if (row.reg.status !== "confirmed") return failCode(res, "REGISTRATION_NOT_FOUND");
		if (!row.reg.email) return failCode(res, "NO_EMAIL");

		let sent: boolean;
		try {
			sent = await confirmationEmail(row.reg, row.event);
		} catch (e) {
			console.error("resendConfirmation email failed:", e);
			return res.status(502).json({ error: "Email provider failed. Try again.", code: "EMAIL_FAILED" });
		}
		if (!sent) {
			return res
				.status(503)
				.json({ error: "Email isn't configured on the server", code: "EMAIL_NOT_CONFIGURED" });
		}
		await RegistrationService.mark_confirmation_sent(id);
		return res.json({ sent: true });
	} catch (e) {
		return fail(res, e, "resendConfirmation");
	}
}
