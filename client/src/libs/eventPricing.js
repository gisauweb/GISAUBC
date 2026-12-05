// Listing cards only; the signup page uses the server quote. Must match backend/src/services/eventPricing.ts.
export const isMembersOnly = (e) => e.priceRegular === null && e.priceMember !== null;

export const memberPrice = (e) => e.priceMember ?? e.priceRegular ?? '0';

export const formatPrice = (str) => (Number(str) === 0 ? 'Free' : `$${str}`);
