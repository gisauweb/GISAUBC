// Listing cards only; the signup page uses the server quote. Must match backend/src/services/eventPricing.ts.
export const isMembersOnly = (e) => e.priceRegular === null && e.priceMember !== null;

export const memberPrice = (e) => e.priceMember ?? e.priceRegular ?? '0';

export const formatPrice = (str) => (Number(str) === 0 ? 'Free' : `$${str}`);

export const FINANCE_EMAIL = 'finance.gisau@gmail.com';

export const money = (dollars) => `$${Number.isInteger(dollars) ? dollars : dollars.toFixed(2)}`;

export const refundMailto = (title, name) =>
	`mailto:${FINANCE_EMAIL}?subject=${encodeURIComponent(`Refund request: ${title} - ${name}`)}`;

// Must match needsRefund in backend/src/services/registrationRules.ts.
export const needsRefund = (r) =>
	Number(r.amountDue) > 0 &&
	(r.paymentStatus === 'paid_interac' || r.paymentStatus === 'paid_cash' || !!r.paymentProofUrl);

export const paymentLabel = (r) => {
	if (r.paymentMethod === 'free' || Number(r.amountDue) === 0) return 'Free';
	if (r.paymentStatus === 'paid_interac' || r.paymentStatus === 'paid_cash') return 'Paid';
	return r.paymentMethod === 'interac' ? 'Interac: being verified' : 'Pay cash at the door';
};

export const getRegisterAction = (post) => {
	if (post.registrationMode === 'internal') {
		return post.spotsLeft === 0 ? { kind: 'full' } : { kind: 'internal', to: `/events/${post.id}/register` };
	}
	if (post.registrationMode === 'external' && post.registrationLink) {
		return { kind: 'external', href: post.registrationLink };
	}
	return { kind: 'none' };
};

export const spotsLeftLabel = (post) =>
	post.registrationMode === 'internal' && post.spotsLeft > 0 && post.spotsLeft <= 10
		? `${post.spotsLeft} spot${post.spotsLeft === 1 ? '' : 's'} left`
		: null;
