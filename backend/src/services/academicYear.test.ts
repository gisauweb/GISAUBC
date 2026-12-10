import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { getCurrentAcademicYear } from "./academicYear.js";

describe("getCurrentAcademicYear", () => {
  it("May 31 evening PDT still prior academic year", () => {
    assert.equal(getCurrentAcademicYear(new Date("2027-06-01T01:00:00Z")), "2026-2027");
  });

  it("June 1 morning PDT starts new academic year", () => {
    assert.equal(getCurrentAcademicYear(new Date("2027-06-01T08:00:00Z")), "2027-2028");
  });
});