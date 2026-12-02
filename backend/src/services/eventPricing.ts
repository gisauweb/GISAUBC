export type EventPrices = { priceMember: string | null; priceRegular: string | null };

export const isMembersOnly = (e: EventPrices): boolean =>
  e.priceRegular === null && e.priceMember !== null;

export type PriceDecision =
  | { ok: true; amountCents: number }
  | { ok: false; error: "MEMBER_ONLY" };

const toCents = (price: string | null | undefined): number => {
  if (price === null || price === undefined) return 0;
  return Math.round(Number(price) * 100);
};

export const decidePrice = (e: EventPrices, isMember: boolean): PriceDecision => {
  if (!isMember && isMembersOnly(e)) {
    return { ok: false, error: "MEMBER_ONLY" };
  }

  if (isMember) {
    const dollars = e.priceMember ?? e.priceRegular ?? "0";
    return { ok: true, amountCents: toCents(dollars) };
  }

  const dollars = e.priceRegular ?? "0";
  return { ok: true, amountCents: toCents(dollars) };
};