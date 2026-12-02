import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { isUniqueViolation } from "./dbErrors.js";

describe("isUniqueViolation", () => {
  it("detects code 23505 on error", () => {
    assert.equal(isUniqueViolation({ code: "23505" }), true);
  });

  it("detects code 23505 on cause", () => {
    assert.equal(isUniqueViolation({ cause: { code: "23505" } }), true);
  });

  it("rejects other codes and null", () => {
    assert.equal(isUniqueViolation({ code: "23503" }), false);
    assert.equal(isUniqueViolation(null), false);
  });
});