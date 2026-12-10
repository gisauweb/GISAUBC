import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  cancelOutcome,
  isIsoWithOffset,
  needsRefund,
  registrationWindowState,
  validateAnswers,
  validateQuestions,
  type RegistrationQuestion,
} from "./registrationRules.js";

const publishedInternal = (overrides: Partial<Parameters<typeof registrationWindowState>[0]> = {}) => ({
  registrationMode: "internal" as const,
  status: "published" as const,
  date: new Date("2026-12-15T02:00:00Z"),
  registrationOpensAt: new Date("2026-11-01T00:00:00Z"),
  registrationClosesAt: new Date("2026-12-10T00:00:00Z"),
  ...overrides,
});

describe("registrationWindowState", () => {
  const now = new Date("2026-11-15T12:00:00Z");

  it("not_internal when mode is not internal", () => {
    assert.equal(
      registrationWindowState({ ...publishedInternal(), registrationMode: "external" }, now),
      "not_internal",
    );
  });

  it("not_internal when status is draft", () => {
    assert.equal(
      registrationWindowState({ ...publishedInternal(), status: "draft" }, now),
      "not_internal",
    );
  });

  it("not_open_yet before opensAt", () => {
    assert.equal(
      registrationWindowState(
        { ...publishedInternal(), registrationOpensAt: new Date("2026-12-01T00:00:00Z") },
        now,
      ),
      "not_open_yet",
    );
  });

  it("closed when now equals closesAt", () => {
    const closes = new Date("2026-11-20T00:00:00Z");
    assert.equal(
      registrationWindowState({ ...publishedInternal(), registrationClosesAt: closes }, closes),
      "closed",
    );
  });

  it("closed when now >= event date", () => {
    const eventDate = new Date("2026-11-10T00:00:00Z");
    assert.equal(
      registrationWindowState({ ...publishedInternal(), date: eventDate, registrationClosesAt: null }, now),
      "closed",
    );
  });

  it("open during window", () => {
    assert.equal(registrationWindowState(publishedInternal(), now), "open");
  });
});

describe("isIsoWithOffset", () => {
  it("rejects datetime without offset or Z", () => {
    assert.equal(isIsoWithOffset("2026-12-01T18:00"), false);
  });

  it("accepts Zulu", () => {
    assert.equal(isIsoWithOffset("2026-12-02T02:00:00.000Z"), true);
  });

  it("accepts explicit offset", () => {
    assert.equal(isIsoWithOffset("2026-12-01T18:00:00-08:00"), true);
  });

  it("rejects strings that only end like an offset", () => {
    assert.equal(isIsoWithOffset("garbage+08:00"), false);
    assert.equal(isIsoWithOffset("2026-13-45T99:00Z"), false);
  });
});

describe("validateQuestions", () => {
  it("accepts valid questions", () => {
    const result = validateQuestions([
      { id: "name", label: " Name ", type: "short_text", required: true },
      {
        id: "pick",
        label: "Pick one",
        type: "select",
        required: false,
        options: [" A ", "B"],
      },
    ]);
    assert.equal(result.ok, true);
    if (!result.ok) return;
    assert.equal(result.questions[0]?.label, "Name");
    assert.deepEqual(result.questions[1]?.options, ["A", "B"]);
    assert.equal("options" in (result.questions[0] ?? {}), false);
  });

  it("rejects more than 20 questions", () => {
    const qs = Array.from({ length: 21 }, (_, i) => ({
      id: `q${i}`,
      label: "L",
      type: "short_text" as const,
      required: false,
    }));
    const result = validateQuestions(qs);
    assert.equal(result.ok, false);
  });

  it("rejects invalid id, duplicate id, bad type, options on short_text", () => {
    const result = validateQuestions([
      { id: "BAD ID", label: "x", type: "short_text", required: true },
      { id: "dup", label: "a", type: "nope", required: true },
      { id: "dup", label: "b", type: "short_text", required: "yes" },
      { id: "with-opt", label: "c", type: "short_text", required: true, options: ["a"] },
    ]);
    assert.equal(result.ok, false);
    if (result.ok) return;
    assert.ok(result.errors.length >= 4);
  });

  it("validates select/checkboxes options", () => {
    const bad = validateQuestions([
      { id: "s", label: "S", type: "select", required: true, options: [] },
    ]);
    assert.equal(bad.ok, false);

    const dup = validateQuestions([
      { id: "c", label: "C", type: "checkboxes", required: true, options: ["a", "a"] },
    ]);
    assert.equal(dup.ok, false);
  });
});

describe("validateQuestions limits", () => {
  it("rejects options on short_text", () => {
    const r = validateQuestions([
      { id: "a", label: "A", type: "short_text", required: true, options: ["x"] },
    ]);
    assert.equal(r.ok, false);
  });

  it("rejects 201-char label and 101-char option", () => {
    const longLabel = validateQuestions([
      { id: "a", label: "x".repeat(201), type: "short_text", required: true },
    ]);
    assert.equal(longLabel.ok, false);
    const longOption = validateQuestions([
      { id: "a", label: "A", type: "select", required: true, options: ["y".repeat(101)] },
    ]);
    assert.equal(longOption.ok, false);
    const edge = validateQuestions([
      { id: "a", label: "x".repeat(200), type: "select", required: true, options: ["y".repeat(100)] },
    ]);
    assert.equal(edge.ok, true);
  });
});

describe("validateAnswers", () => {
  const questions: RegistrationQuestion[] = [
    { id: "req-text", label: "Required", type: "short_text", required: true },
    { id: "opt-long", label: "Optional", type: "long_text", required: false },
    { id: "pick", label: "Pick", type: "select", required: true, options: ["Red", "Blue"] },
    { id: "boxes", label: "Boxes", type: "checkboxes", required: false, options: ["X", "Y"] },
    { id: "yn", label: "YN", type: "yes_no", required: true },
  ];

  it("validates and orders answers", () => {
    const result = validateAnswers(questions, {
      "req-text": " hello ",
      pick: "Red",
      yn: false,
      boxes: ["X"],
    });
    assert.equal(result.ok, true);
    if (!result.ok) return;
    assert.deepEqual(result.answers.map((a) => a.questionId), ["req-text", "pick", "boxes", "yn"]);
    assert.equal(result.answers[0]?.value, "hello");
    assert.equal(result.answers[3]?.value, false);
    assert.ok(!result.answers.some((a) => a.questionId === "opt-long"));
  });

  it("errors on unknown keys and validation failures", () => {
    const result = validateAnswers(questions, {
      unknown: "x",
      "req-text": "",
      pick: "Green",
      boxes: ["X", "X"],
    });
    assert.equal(result.ok, false);
    if (result.ok) return;
    const ids = result.errors.map((e) => e.questionId);
    assert.ok(ids.includes("unknown"));
    assert.ok(ids.includes("req-text"));
    assert.ok(ids.includes("pick"));
    assert.ok(ids.includes("boxes"));
  });

  it("rejects missing required yes_no is ok with false", () => {
    const qs: RegistrationQuestion[] = [{ id: "yn", label: "Q", type: "yes_no", required: true }];
    const missing = validateAnswers(qs, {});
    assert.equal(missing.ok, false);
    const ok = validateAnswers(qs, { yn: false });
    assert.equal(ok.ok, true);
  });

  it("errors on wrong-type optional answer instead of omitting silently", () => {
    const qs: RegistrationQuestion[] = [
      { id: "opt-note", label: "Note", type: "short_text", required: false },
    ];
    const result = validateAnswers(qs, { "opt-note": 42 });
    assert.equal(result.ok, false);
    if (result.ok) return;
    assert.deepEqual(result.errors, [{ questionId: "opt-note", message: "must be a string" }]);
  });
});

describe("validateAnswers long_text", () => {
  const qs: RegistrationQuestion[] = [{ id: "t", label: "T", type: "long_text", required: true }];
  it("rejects over 2000 chars, accepts 2000", () => {
    assert.equal(validateAnswers(qs, { t: "a".repeat(2001) }).ok, false);
    assert.equal(validateAnswers(qs, { t: "a".repeat(2000) }).ok, true);
  });
});

describe("needsRefund", () => {
  const base = { amountDue: "10", paymentStatus: "unpaid", paymentProofUrl: null as string | null };

  it("free event never needs refund", () => {
    assert.equal(needsRefund({ ...base, amountDue: "0" }), false);
  });

  it("unpaid cash without proof", () => {
    assert.equal(needsRefund({ ...base, paymentStatus: "pending_cash" }), false);
  });

  it("paid cash needs refund", () => {
    assert.equal(needsRefund({ ...base, paymentStatus: "paid_cash" }), true);
  });

  it("interac with proof unverified needs refund", () => {
    assert.equal(
      needsRefund({
        ...base,
        paymentStatus: "pending_interac",
        paymentProofUrl: "https://x/y.png",
      }),
      true,
    );
  });

  it("interac verified needs refund", () => {
    assert.equal(needsRefund({ ...base, paymentStatus: "paid_interac" }), true);
  });
});

describe("cancelOutcome", () => {
  const eventDate = new Date("2026-12-01T00:00:00Z");
  const before = new Date("2026-11-15T00:00:00Z");

  const reg = {
    status: "confirmed" as const,
    amountDue: "10",
    paymentStatus: "paid_cash",
    paymentProofUrl: null as string | null,
  };

  it("free confirmed → ok, no refund", () => {
    const out = cancelOutcome({ ...reg, amountDue: "0", paymentStatus: "unpaid" }, eventDate, before);
    assert.deepEqual(out, { ok: true, refundNeeded: false });
  });

  it("cash unpaid → ok, no refund", () => {
    const out = cancelOutcome({ ...reg, paymentStatus: "pending_cash" }, eventDate, before);
    assert.deepEqual(out, { ok: true, refundNeeded: false });
  });

  it("cash paid → ok, refund", () => {
    const out = cancelOutcome(reg, eventDate, before);
    assert.deepEqual(out, { ok: true, refundNeeded: true });
  });

  it("interac proof unverified → ok, refund", () => {
    const out = cancelOutcome(
      { ...reg, paymentStatus: "pending_interac", paymentProofUrl: "https://proof" },
      eventDate,
      before,
    );
    assert.deepEqual(out, { ok: true, refundNeeded: true });
  });

  it("interac verified → ok, refund", () => {
    const out = cancelOutcome({ ...reg, paymentStatus: "paid_interac" }, eventDate, before);
    assert.deepEqual(out, { ok: true, refundNeeded: true });
  });

  it("already cancelled → NOT_ACTIVE", () => {
    assert.deepEqual(
      cancelOutcome({ ...reg, status: "cancelled" }, eventDate, before),
      { ok: false, error: "NOT_ACTIVE" },
    );
  });

  it("now === eventDate → EVENT_STARTED", () => {
    assert.deepEqual(cancelOutcome(reg, eventDate, eventDate), { ok: false, error: "EVENT_STARTED" });
  });
});