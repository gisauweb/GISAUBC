import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { closesBeforeOpens, validatePostInput } from "./postInput.js";

const base = {
  title: "T",
  date: "2026-12-01T18:00:00-08:00",
  location: "UBC",
  type: "event",
  coverImage: "x.png",
};
const patch = (b: unknown) => validatePostInput(b, { partial: true });
const fieldErr = (b: unknown, f: string) => {
  const r = patch(b);
  return !r.ok && f in r.details;
};

describe("validatePostInput", () => {
  it("accepts a valid create body and converts dates", () => {
    const r = validatePostInput(base, { partial: false });
    assert.ok(r.ok && r.data.date instanceof Date);
  });
  it("create requires core fields; partial does not", () => {
    const r = validatePostInput({}, { partial: false });
    assert.ok(!r.ok);
    for (const k of ["title", "date", "location", "type", "coverImage"]) {
      assert.ok(k in r.details, k);
    }
    assert.ok(patch({}).ok);
  });
  it("rejects dates without offset (R4)", () => {
    assert.ok(fieldErr({ date: "2026-12-01T18:00" }, "date"));
    assert.ok(fieldErr({ registrationOpensAt: "2026-12-01T18:00:00" }, "registrationOpensAt"));
    assert.ok(patch({ registrationOpensAt: null }).ok);
  });
  it("rejects closesAt <= opensAt", () => {
    const o = "2026-12-01T10:00:00Z";
    assert.ok(fieldErr({ registrationOpensAt: o, registrationClosesAt: o }, "registrationClosesAt"));
    assert.ok(patch({ registrationOpensAt: o, registrationClosesAt: "2026-12-01T11:00:00Z" }).ok);
  });
  it("closesBeforeOpens handles one-sided and null values", () => {
    const a = new Date("2026-12-01T10:00:00Z");
    const b = new Date("2026-12-01T11:00:00Z");
    assert.ok(closesBeforeOpens(b, a));
    assert.ok(closesBeforeOpens(a, a));
    assert.ok(!closesBeforeOpens(a, b));
    assert.ok(!closesBeforeOpens(null, a));
    assert.ok(!closesBeforeOpens(a, undefined));
  });
  it("trims strings", () => {
    const r = patch({ title: "  Hi  ", description: " d " });
    assert.ok(r.ok);
    assert.equal(r.data.title, "Hi");
    assert.equal(r.data.description, "d");
  });
  it("validates prices", () => {
    for (const p of ["10", "10.5", "10.50", null]) assert.ok(patch({ priceMember: p }).ok, String(p));
    for (const p of ["-1", "10.123", "abc", 10, "123456789"]) assert.ok(fieldErr({ priceMember: p }, "priceMember"), String(p));
  });
  it("validates capacity", () => {
    for (const c of [null, 1]) assert.ok(patch({ capacity: c }).ok);
    for (const c of [0, 1.5, "3"]) assert.ok(fieldErr({ capacity: c }, "capacity"));
  });
  it("rejects bad registrationMode and status", () => {
    assert.ok(fieldErr({ registrationMode: "stripe" }, "registrationMode"));
    assert.ok(fieldErr({ status: "archived" }, "status"));
  });
  it("validates questions", () => {
    assert.ok(fieldErr({ registrationQuestions: [{ id: "BAD" }] }, "registrationQuestions"));
    assert.ok(patch({ registrationQuestions: [] }).ok);
  });
  it("drops unknown keys", () => {
    const r = validatePostInput({ ...base, id: 5, createdAt: "x" }, { partial: false });
    assert.ok(r.ok);
    assert.deepEqual(Object.keys(r.data).sort(), Object.keys(base).sort());
  });
  it("partial ignores type", () => {
    const r = patch({ type: "rantangan", title: "A" });
    assert.ok(r.ok);
    assert.deepEqual(Object.keys(r.data), ["title"]);
  });
});
