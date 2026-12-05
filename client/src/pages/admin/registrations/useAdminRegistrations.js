import { adminUpdateRegistration, getEventRegistrations } from 'libs/registrations';
import useSWR from 'swr';

export default function useAdminRegistrations(token, eventId, includeCancelled, refreshInterval = 0) {
	const key = eventId ? ['admin-regs', eventId, includeCancelled, token] : null;
	const { data, error, mutate } = useSWR(key, ([, id, c, t]) => getEventRegistrations(t, id, c), {
		refreshInterval,
		keepPreviousData: true,
	});

	// The server returns the bare row, so keep the live-membership flags from the list.
	const merge = (reg) => {
		const apply = (cur = []) => {
			if (!cur.some((r) => r.id === reg.id)) {
				return [...cur, { liveIsMember: reg.isMember, liveMembershipUnpaid: false, ...reg }];
			}
			return cur.map((r) => (r.id === reg.id ? { ...r, ...reg } : r));
		};
		return mutate(apply, { revalidate: false });
	};

	const patch = async (id, body) => {
		try {
			await merge(await adminUpdateRegistration(token, id, body));
			return true;
		} catch (e) {
			// eslint-disable-next-line no-alert
			window.alert(e.message);
			return false;
		}
	};

	return { rows: data, error, merge, patch, mutate };
}
