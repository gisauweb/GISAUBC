import { adminUpdateRegistration, getEventRegistrations } from 'libs/registrations';
import useSWR from 'swr';

export default function useAdminRegistrations(token, eventId, includeCancelled, refreshInterval = 0) {
	const key = eventId ? ['admin-regs', eventId, includeCancelled, token] : null;
	const { data, error, mutate } = useSWR(key, ([, id, c, t]) => getEventRegistrations(t, id, c), {
		refreshInterval,
		keepPreviousData: true,
		// SWR stops polling after an error and backs off; keep the door list retrying at its normal pace.
		...(refreshInterval && {
			onErrorRetry: (e, k, c, revalidate, opts) => setTimeout(() => revalidate(opts), refreshInterval),
		}),
	});

	// The server returns the bare row, so keep the live-membership flags from the list.
	const merge = (reg) => {
		// A new token starts an empty cache entry, so fall back to the rows on screen.
		const apply = (cur = data ?? []) => {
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
