export type RegistrationMode = "none" | "external" | "internal";
export type WindowState = "open" | "not_internal" | "not_open_yet" | "closed";

export const registrationWindowState = (
  post: {
    registrationMode: RegistrationMode;
    status: "draft" | "published";
    date: Date;
    registrationOpensAt: Date | null;
    registrationClosesAt: Date | null;
  },
  now: Date,
): WindowState => {
  if (post.registrationMode !== "internal" || post.status !== "published") {
    return "not_internal";
  }
  if (post.registrationOpensAt && now < post.registrationOpensAt) {
    return "not_open_yet";
  }
  if ((post.registrationClosesAt && now >= post.registrationClosesAt) || now >= post.date) {
    return "closed";
  }
  return "open";
};

export type QuestionType = "short_text" | "long_text" | "select" | "checkboxes" | "yes_no";

export type RegistrationQuestion = {
  id: string;
  label: string;
  type: QuestionType;
  required: boolean;
  options?: string[];
};

export type RegistrationAnswer = {
  questionId: string;
  label: string;
  value: string | string[] | boolean;
};

const QUESTION_TYPES = new Set<QuestionType>([
  "short_text",
  "long_text",
  "select",
  "checkboxes",
  "yes_no",
]);

const ID_RE = /^[a-z0-9_-]{1,40}$/;

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);

const parseOptions = (
  raw: unknown,
  errors: string[],
  prefix: string,
): string[] | undefined => {
  if (!Array.isArray(raw)) {
    errors.push(`${prefix}: options must be an array`);
    return undefined;
  }
  if (raw.length < 1 || raw.length > 30) {
    errors.push(`${prefix}: options must have 1–30 items`);
    return undefined;
  }
  const options: string[] = [];
  const seen = new Set<string>();
  for (let i = 0; i < raw.length; i++) {
    const item = raw[i];
    if (typeof item !== "string") {
      errors.push(`${prefix}: option ${i} must be a string`);
      continue;
    }
    const trimmed = item.trim();
    if (trimmed.length < 1 || trimmed.length > 100) {
      errors.push(`${prefix}: option ${i} must be 1–100 characters after trim`);
      continue;
    }
    if (seen.has(trimmed)) {
      errors.push(`${prefix}: duplicate option "${trimmed}"`);
      continue;
    }
    seen.add(trimmed);
    options.push(trimmed);
  }
  return options.length === raw.length ? options : undefined;
};

export const validateQuestions = (
  input: unknown,
):
  | { ok: true; questions: RegistrationQuestion[] }
  | { ok: false; errors: string[] } => {
  if (!Array.isArray(input)) {
    return { ok: false, errors: ["questions must be an array"] };
  }
  if (input.length > 20) {
    return { ok: false, errors: ["at most 20 questions allowed"] };
  }

  const errors: string[] = [];
  const seenIds = new Set<string>();
  const questions: RegistrationQuestion[] = [];

  for (let i = 0; i < input.length; i++) {
    const raw = input[i];
    const prefix = `question[${i}]`;
    if (!isRecord(raw)) {
      errors.push(`${prefix}: must be an object`);
      continue;
    }

    const id = raw.id;
    if (typeof id !== "string" || !ID_RE.test(id)) {
      errors.push(`${prefix}: id must match /^[a-z0-9_-]{1,40}$/`);
    } else if (seenIds.has(id)) {
      errors.push(`${prefix}: duplicate id "${id}"`);
    } else {
      seenIds.add(id);
    }

    const labelRaw = raw.label;
    const label = typeof labelRaw === "string" ? labelRaw.trim() : "";
    if (label.length < 1 || label.length > 200) {
      errors.push(`${prefix}: label must be 1–200 characters after trim`);
    }

    const type = raw.type;
    if (typeof type !== "string" || !QUESTION_TYPES.has(type as QuestionType)) {
      errors.push(`${prefix}: invalid type`);
    }

    if (typeof raw.required !== "boolean") {
      errors.push(`${prefix}: required must be a boolean`);
    }

    if (typeof id !== "string" || !ID_RE.test(id) || typeof type !== "string") {
      continue;
    }
  }

  if (errors.length > 0) {
    return { ok: false, errors };
  }

  for (let i = 0; i < input.length; i++) {
    const raw = input[i] as Record<string, unknown>;
    const prefix = `question[${i}]`;
    const id = raw.id as string;
    const type = raw.type as QuestionType;
    const label = (raw.label as string).trim();
    const required = raw.required as boolean;
    const hasOptions = Object.prototype.hasOwnProperty.call(raw, "options");

    let options: string[] | undefined;
    if (type === "select" || type === "checkboxes") {
      options = parseOptions(raw.options, errors, prefix);
      if (!options) {
        continue;
      }
    } else if (hasOptions) {
      errors.push(`${prefix}: options not allowed for type ${type}`);
      continue;
    }

    const q: RegistrationQuestion = { id, label, type, required };
    if (options !== undefined) {
      q.options = options;
    }
    questions.push(q);
  }

  if (errors.length > 0) {
    return { ok: false, errors };
  }
  return { ok: true, questions };
};

/** True only for absent or genuinely empty values — not wrong types (those must fail validation). */
const isAbsentOrEmpty = (type: QuestionType, value: unknown): boolean => {
  if (value === undefined || value === null) return true;
  if (type === "yes_no") return false;
  if (type === "checkboxes") {
    return Array.isArray(value) && value.length === 0;
  }
  if (typeof value !== "string") return false;
  return value.trim().length === 0;
};

export const validateAnswers = (
  questions: RegistrationQuestion[],
  input: unknown,
):
  | { ok: true; answers: RegistrationAnswer[] }
  | { ok: false; errors: { questionId: string; message: string }[] } => {
  if (!isRecord(input)) {
    return { ok: false, errors: [{ questionId: "", message: "answers must be an object" }] };
  }

  const byId = new Map(questions.map((q) => [q.id, q]));
  const errors: { questionId: string; message: string }[] = [];

  for (const key of Object.keys(input)) {
    if (!byId.has(key)) {
      errors.push({ questionId: key, message: "unknown question" });
    }
  }

  const answers: RegistrationAnswer[] = [];

  for (const q of questions) {
    const hasKey = Object.prototype.hasOwnProperty.call(input, q.id);
    const raw = input[q.id];

    if (!hasKey) {
      if (q.required) {
        errors.push({ questionId: q.id, message: "required" });
      }
      continue;
    }

    if (q.required && isAbsentOrEmpty(q.type, raw)) {
      errors.push({ questionId: q.id, message: "required" });
      continue;
    }

    if (!q.required && isAbsentOrEmpty(q.type, raw)) {
      continue;
    }

    switch (q.type) {
      case "short_text": {
        if (typeof raw !== "string") {
          errors.push({ questionId: q.id, message: "must be a string" });
          break;
        }
        const v = raw.trim();
        if (v.length > 200) {
          errors.push({ questionId: q.id, message: "at most 200 characters" });
          break;
        }
        answers.push({ questionId: q.id, label: q.label, value: v });
        break;
      }
      case "long_text": {
        if (typeof raw !== "string") {
          errors.push({ questionId: q.id, message: "must be a string" });
          break;
        }
        const v = raw.trim();
        if (v.length > 2000) {
          errors.push({ questionId: q.id, message: "at most 2000 characters" });
          break;
        }
        answers.push({ questionId: q.id, label: q.label, value: v });
        break;
      }
      case "select": {
        if (typeof raw !== "string") {
          errors.push({ questionId: q.id, message: "must be a string" });
          break;
        }
        const opts = q.options ?? [];
        if (!opts.includes(raw)) {
          errors.push({ questionId: q.id, message: "invalid option" });
          break;
        }
        answers.push({ questionId: q.id, label: q.label, value: raw });
        break;
      }
      case "checkboxes": {
        if (!Array.isArray(raw)) {
          errors.push({ questionId: q.id, message: "must be an array" });
          break;
        }
        const opts = new Set(q.options ?? []);
        const picked: string[] = [];
        const seen = new Set<string>();
        for (const item of raw) {
          if (typeof item !== "string") {
            errors.push({ questionId: q.id, message: "each option must be a string" });
            picked.length = 0;
            break;
          }
          if (!opts.has(item)) {
            errors.push({ questionId: q.id, message: "invalid option" });
            picked.length = 0;
            break;
          }
          if (seen.has(item)) {
            errors.push({ questionId: q.id, message: "duplicate selection" });
            picked.length = 0;
            break;
          }
          seen.add(item);
          picked.push(item);
        }
        if (picked.length > 0) {
          answers.push({ questionId: q.id, label: q.label, value: picked });
        }
        break;
      }
      case "yes_no": {
        if (typeof raw !== "boolean") {
          errors.push({ questionId: q.id, message: "must be a boolean" });
          break;
        }
        answers.push({ questionId: q.id, label: q.label, value: raw });
        break;
      }
      default:
        break;
    }
  }

  if (errors.length > 0) {
    return { ok: false, errors };
  }
  return { ok: true, answers };
};

export const needsRefund = (r: {
  amountDue: string;
  paymentStatus: string;
  paymentProofUrl: string | null;
}): boolean => {
  if (Number(r.amountDue) <= 0) return false;
  if (r.paymentStatus === "paid_interac" || r.paymentStatus === "paid_cash") return true;
  if (r.paymentProofUrl !== null && r.paymentProofUrl !== "") return true;
  return false;
};

export const cancelOutcome = (
  r: {
    status: "confirmed" | "cancelled";
    amountDue: string;
    paymentStatus: string;
    paymentProofUrl: string | null;
  },
  eventDate: Date,
  now: Date,
):
  | { ok: true; refundNeeded: boolean }
  | { ok: false; error: "NOT_ACTIVE" | "EVENT_STARTED" } => {
  if (r.status !== "confirmed") {
    return { ok: false, error: "NOT_ACTIVE" };
  }
  if (now >= eventDate) {
    return { ok: false, error: "EVENT_STARTED" };
  }
  return { ok: true, refundNeeded: needsRefund(r) };
};

const ISO_OFFSET_RE =
  /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:\d{2})$/;

export const isIsoWithOffset = (s: unknown): s is string =>
  typeof s === "string" && ISO_OFFSET_RE.test(s) && !Number.isNaN(Date.parse(s));
