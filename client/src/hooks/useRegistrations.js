import useSWR from 'swr';
import { getMine, getQuote } from 'libs/registrations';

export function useMyRegistrations(token) {
	const { data, error, mutate } = useSWR(token ? ['/registrations/me', token] : null, ([, t]) => getMine(t));
	return { registrations: data || [], loading: !error && !data, error, mutate };
}

export function useQuote(eventId, token) {
	const key = token && eventId ? ['/registrations/quote', eventId, token] : null;
	const { data, error, mutate } = useSWR(key, ([, id, t]) => getQuote(t, id));
	return { quote: data, loading: !error && !data, error, mutate };
}
