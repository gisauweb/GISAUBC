const MAP: Record<string, [number, string]> = {
  EVENT_NOT_FOUND: [404, "Event not found"],
  NOT_INTERNAL: [400, "This event doesn't take signups on the website"],
  NOT_OPEN_YET: [403, "Signups haven't opened yet"],
  CLOSED: [403, "Signups are closed"],
  MEMBER_ONLY: [403, "This event is for GISAU members only"],
  INVALID_ANSWERS: [400, "Some answers need fixing"],
  INVALID_STUDENT_ID: [400, "Student ID must be 8 digits"],
  INVALID_NAME: [400, "Enter your first and last name"],
  INVALID_AMOUNT: [400, "Amount must be a number of dollars, 0 or more"],
  PAYMENT_METHOD_REQUIRED: [400, "Choose Interac or cash"],
  INVALID_PROOF: [400, "Please re-upload your payment screenshot"],
  ALREADY_REGISTERED: [409, "You're already signed up for this event"],
  EVENT_FULL: [409, "This event is full"],
  EVENT_STARTED: [
    409,
    "This event has already started, so it can't be cancelled online. Email finance.gisau@gmail.com",
  ],
  REGISTRATION_NOT_FOUND: [404, "No active signup found"],
  NOT_ACTIVE: [409, "This signup is cancelled"],
  MEMBER_NOT_FOUND: [404, "No current-year member found"],
  REFUND_NOT_APPLICABLE: [409, "This signup has no refund to process"],
  REFUND_NOTE_REQUIRED: [400, "Add a note explaining why the refund was declined"],
  REFUND_NOTE_TOO_LONG: [400, "Refund note must be 500 characters or fewer"],
  REFUND_ALREADY_RESOLVED: [409, "This refund is already resolved"],
  BAD_REQUEST: [400, "Invalid request"],
  NO_EMAIL: [400, "This signup has no email address"],
};

export type HttpError = {
  status: number;
  body: { error: string; code: string; details?: unknown };
};

// Unknown errors are the caller's job to log; they come back as 500.
export const toHttpError = (err: unknown): HttpError => {
  const code = err instanceof Error ? err.message : "";
  const hit = Object.hasOwn(MAP, code) ? MAP[code] : undefined;
  if (!hit) return { status: 500, body: { error: "Server error", code: "SERVER_ERROR" } };
  const details = (err as { details?: unknown }).details;
  return {
    status: hit[0],
    body: { error: hit[1], code, ...(details !== undefined && { details }) },
  };
};

// Always the generated-identity range, never a float, string, or 0.
export const parseId = (v: unknown): number | null => {
  const n = typeof v === "string" && /^\d+$/.test(v) ? Number(v) : v;
  return typeof n === "number" && Number.isInteger(n) && n > 0 && n <= 2147483647 ? n : null;
};
