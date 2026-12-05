import {
  isIsoWithOffset,
  validateQuestions,
  type RegistrationQuestion,
} from "./registrationRules.js";

export type PostInput = {
  title?: string;
  description?: string | null;
  date?: Date;
  location?: string;
  type?: "event" | "rantangan";
  coverImage?: string;
  registrationMode?: "none" | "external" | "internal";
  registrationLink?: string | null;
  registrationButtonText?: string | null;
  registrationOpensAt?: Date | null;
  registrationClosesAt?: Date | null;
  registrationQuestions?: RegistrationQuestion[];
  priceMember?: string | null;
  priceRegular?: string | null;
  capacity?: number | null;
  status?: "draft" | "published";
};

export type PostInputResult =
  | { ok: true; data: PostInput }
  | { ok: false; details: Record<string, string> };

const REQUIRED_ON_CREATE = ["title", "date", "location", "type", "coverImage"] as const;
const PRICE_RE = /^\d{1,8}(\.\d{1,2})?$/;

const str = (max: number, nullable: boolean) => (v: unknown) =>
  v === null && nullable
    ? { v }
    : typeof v !== "string" || v.trim() === "" || v.trim().length > max
      ? { err: `must be a non-empty string up to ${max} characters` }
      : { v: v.trim() };

export const CLOSE_AFTER_OPEN = "Signups must close after they open";

export const closesBeforeOpens = (
  opens: Date | null | undefined,
  closes: Date | null | undefined,
): boolean => !!opens && !!closes && closes <= opens;

const oneOf = (values: string[]) => (v: unknown) =>
  typeof v === "string" && values.includes(v)
    ? { v }
    : { err: `must be one of ${values.join(", ")}` };

const dateField = (nullable: boolean) => (v: unknown) =>
  v === null && nullable
    ? { v }
    : isIsoWithOffset(v)
      ? { v: new Date(v) }
      : { err: "must be an ISO date-time with a timezone offset" };

const price = (v: unknown) =>
  v === null || (typeof v === "string" && PRICE_RE.test(v))
    ? { v }
    : { err: "must be null or a non-negative amount with at most 2 decimals" };

const FIELDS: Record<string, (v: unknown) => { v?: unknown; err?: string }> = {
  title: str(255, false),
  description: (v) =>
    v === null
      ? { v }
      : typeof v === "string"
        ? { v: v.trim() }
        : { err: "must be a string or null" },
  date: dateField(false),
  location: str(255, false),
  type: oneOf(["event", "rantangan"]),
  coverImage: str(512, false),
  registrationMode: oneOf(["none", "external", "internal"]),
  registrationLink: str(512, true),
  registrationButtonText: str(255, true),
  registrationOpensAt: dateField(true),
  registrationClosesAt: dateField(true),
  registrationQuestions: (v) => {
    const r = validateQuestions(v);
    return r.ok ? { v: r.questions } : { err: r.errors.join("; ") };
  },
  priceMember: price,
  priceRegular: price,
  capacity: (v) =>
    v === null || (typeof v === "number" && Number.isInteger(v) && v >= 1)
      ? { v }
      : { err: "must be null or an integer of at least 1" },
  status: oneOf(["draft", "published"]),
};

// `type` is fixed once a post exists, so PATCH ignores it like any unknown key.
export const validatePostInput = (
  body: unknown,
  { partial }: { partial: boolean },
): PostInputResult => {
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    return { ok: false, details: { body: "must be an object" } };
  }
  const input = body as Record<string, unknown>;
  const details: Record<string, string> = {};
  const data: Record<string, unknown> = {};

  for (const [key, check] of Object.entries(FIELDS)) {
    if (!(key in input) || (partial && key === "type")) continue;
    const r = check(input[key]);
    if (r.err) details[key] = r.err;
    else data[key] = r.v;
  }
  if (!partial) {
    for (const key of REQUIRED_ON_CREATE) {
      if (!(key in input)) details[key] = "is required";
    }
  }

  if (
    closesBeforeOpens(
      data.registrationOpensAt as Date | null | undefined,
      data.registrationClosesAt as Date | null | undefined,
    )
  ) {
    details.registrationClosesAt = CLOSE_AFTER_OPEN;
  }

  return Object.keys(details).length > 0
    ? { ok: false, details }
    : { ok: true, data: data as PostInput };
};
