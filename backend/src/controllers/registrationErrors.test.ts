import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { parseId, toHttpError } from "./registrationErrors.js";

describe("toHttpError", () => {
  it("maps known codes to status and message", () => {
    const r = toHttpError(new Error("EVENT_FULL"));
    assert.equal(r.status, 409);
    assert.deepEqual(r.body, { error: "This event is full", code: "EVENT_FULL" });
    assert.equal(toHttpError(new Error("CLOSED")).status, 403);
    assert.equal(toHttpError(new Error("REFUND_ALREADY_RESOLVED")).status, 409);
    assert.equal(toHttpError(new Error("INVALID_NAME")).status, 400);
    assert.equal(toHttpError(new Error("NOT_ACTIVE")).status, 409);
  });

  it("includes details for INVALID_ANSWERS", () => {
    const details = [{ id: "q1", message: "Required" }];
    const r = toHttpError(Object.assign(new Error("INVALID_ANSWERS"), { details }));
    assert.equal(r.status, 400);
    assert.deepEqual(r.body.details, details);
  });

  it("returns 500 for unknown errors and inherited object keys", () => {
    assert.equal(toHttpError(new Error("boom")).status, 500);
    assert.equal(toHttpError(new Error("constructor")).status, 500);
    assert.equal(toHttpError("nope").status, 500);
  });
});

describe("parseId", () => {
  it("accepts positive integers and digit strings", () => {
    assert.equal(parseId(7), 7);
    assert.equal(parseId("12"), 12);
  });
  it("rejects everything else", () => {
    for (const v of [0, -1, 1.5, "1.5", "abc", "", "-3", NaN, null, undefined, {}, 2 ** 31])
      assert.equal(parseId(v), null, String(v));
  });
});
