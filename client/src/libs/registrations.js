import supabase from 'libs/supabaseClient';

const base = `${import.meta.env.VITE_API_BASE_URL}/registrations`;
const MAX_PROOF_BYTES = 5 * 1024 * 1024;

async function request(path, token, { method = 'GET', body } = {}) {
	const res = await fetch(`${base}${path}`, {
		method,
		headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
		body: body === undefined ? undefined : JSON.stringify(body),
	});
	const data = await res.json().catch(() => ({}));
	if (!res.ok) {
		const err = new Error(data.error || 'Request failed');
		err.code = data.code;
		err.details = data.details;
		throw err;
	}
	return data;
}

export const getQuote = (token, eventId) => request(`/quote/${eventId}`, token);
export const register = (token, body) => request('', token, { method: 'POST', body });
export const cancel = (token, eventId) => request(`/${eventId}`, token, { method: 'DELETE' });
export const getMine = (token) => request('/me', token);

export function getEventRegistrations(token, eventId, includeCancelled) {
	return request(`/admin/event/${eventId}${includeCancelled ? '?includeCancelled=1' : ''}`, token);
}
export const getRefunds = (token, status) => request(`/admin/refunds?status=${status}`, token);
export const adminUpdateRegistration = (token, id, body) => request(`/admin/${id}`, token, { method: 'PATCH', body });
export const addWalkIn = (token, body) => request('/admin/walk-in', token, { method: 'POST', body });
export const resendConfirmation = (token, id) => request(`/admin/${id}/resend-email`, token, { method: 'POST' });

export async function uploadEventProof(file, userId, eventId) {
	if (!file.type.startsWith('image/') || file.size > MAX_PROOF_BYTES) throw new Error('Upload an image up to 5 MB.');
	const ext = file.type.split('/')[1].replace(/\W/g, '');
	const path = `${userId}/events/${eventId}-${Date.now()}.${ext}`;
	const { error } = await supabase.storage.from('payment_proofs').upload(path, file, { upsert: false });
	if (error) throw error;
	return supabase.storage.from('payment_proofs').getPublicUrl(path).data.publicUrl;
}
