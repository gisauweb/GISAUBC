import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { decidePrice, isMembersOnly, type EventPrices } from "./eventPricing.js";

describe("isMembersOnly", () => {
  it("true when priceRegular is null and priceMember is set", () => {
    assert.equal(isMembersOnly({ priceMember: "10", priceRegular: null }), true);
    assert.equal(isMembersOnly({ priceMember: "0", priceRegular: null }), true);
  });

  it("false otherwise", () => {
    assert.equal(isMembersOnly({ priceMember: null, priceRegular: null }), false);
    assert.equal(isMembersOnly({ priceMember: "10", priceRegular: "15" }), false);
    assert.equal(isMembersOnly({ priceMember: null, priceRegular: "15" }), false);
  });
});

describe("decidePrice", () => {
  const cases: {
    label: string;
    prices: EventPrices;
    member: { ok: true; amountCents: number } | { ok: false; error: "MEMBER_ONLY" };
    nonMember: { ok: true; amountCents: number } | { ok: false; error: "MEMBER_ONLY" };
  }[] = [
    {
      label: "null null — free for everyone",
      prices: { priceMember: null, priceRegular: null },
      member: { ok: true, amountCents: 0 },
      nonMember: { ok: true, amountCents: 0 },
    },
    {
      label: "0 0 — free for everyone",
      prices: { priceMember: "0", priceRegular: "0" },
      member: { ok: true, amountCents: 0 },
      nonMember: { ok: true, amountCents: 0 },
    },
    {
      label: "0 5 — free members only",
      prices: { priceMember: "0", priceRegular: "5" },
      member: { ok: true, amountCents: 0 },
      nonMember: { ok: true, amountCents: 500 },
    },
    {
      label: "10 15 — normal paid",
      prices: { priceMember: "10", priceRegular: "15" },
      member: { ok: true, amountCents: 1000 },
      nonMember: { ok: true, amountCents: 1500 },
    },
    {
      label: "10 null — members only paid",
      prices: { priceMember: "10", priceRegular: null },
      member: { ok: true, amountCents: 1000 },
      nonMember: { ok: false, error: "MEMBER_ONLY" },
    },
    {
      label: "0 null — members only free (R3)",
      prices: { priceMember: "0.00", priceRegular: null },
      member: { ok: true, amountCents: 0 },
      nonMember: { ok: false, error: "MEMBER_ONLY" },
    },
    {
      label: "null 15 — one price for everyone (P1)",
      prices: { priceMember: null, priceRegular: "15" },
      member: { ok: true, amountCents: 1500 },
      nonMember: { ok: true, amountCents: 1500 },
    },
  ];

  for (const c of cases) {
    it(c.label, () => {
      assert.deepEqual(decidePrice(c.prices, true), c.member);
      assert.deepEqual(decidePrice(c.prices, false), c.nonMember);
    });
  }
});