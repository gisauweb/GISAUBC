import { formatEventDate } from 'libs/datetime';
import { useSearchParams } from 'react-router-dom';
import useSWR from 'swr';
import AttendeesView from './registrations/AttendeesView';
import DoorModeView from './registrations/DoorModeView';
import RefundsView from './registrations/RefundsView';

const VIEWS = [
	['attendees', 'Attendees'],
	['door', 'Door mode'],
	['refunds', 'Refunds'],
];

async function fetchEvents([, token]) {
	const url = `${import.meta.env.VITE_API_BASE_URL}/posts/admin/all`;
	const res = await fetch(url, { headers: { Authorization: `Bearer ${token}` } });
	if (!res.ok) throw new Error('Failed to load events');
	const posts = await res.json();
	const startOfToday = new Date().setHours(0, 0, 0, 0);
	const internal = posts.filter((p) => p.registrationMode === 'internal');
	const upcoming = internal
		.filter((p) => new Date(p.date) >= startOfToday)
		.sort((a, b) => new Date(a.date) - new Date(b.date));
	const past = internal
		.filter((p) => new Date(p.date) < startOfToday)
		.sort((a, b) => new Date(b.date) - new Date(a.date));
	return [...upcoming, ...past];
}

export default function AdminRegistrations({ token }) {
	const [params, setParams] = useSearchParams();
	const { data: events, error } = useSWR(token ? ['admin-events', token] : null, fetchEvents, {
		keepPreviousData: true,
	});

	const view = VIEWS.some(([k]) => k === params.get('view')) ? params.get('view') : 'attendees';
	const event = events?.find((e) => e.id === Number(params.get('event'))) ?? events?.[0];

	const set = (key, value) => {
		const next = new URLSearchParams(params);
		next.set(key, value);
		setParams(next, { replace: true });
	};

	return (
		<main className='h-full overflow-y-auto p-4 sm:p-6'>
			<h1 className='text-xl font-bold text-gray-900 mb-4'>Event Registrations</h1>
			<div className='flex flex-wrap items-center gap-2 mb-4'>
				{VIEWS.map(([key, label]) => (
					<button
						key={key}
						type='button'
						onClick={() => set('view', key)}
						className={`px-4 py-2 text-sm font-medium rounded-lg ${
							view === key ? 'bg-primary text-white' : 'bg-white border border-gray-200 text-gray-600'
						}`}
					>
						{label}
					</button>
				))}
				{view !== 'refunds' && events?.length > 0 && (
					<select
						value={event?.id ?? ''}
						onChange={(e) => set('event', e.target.value)}
						className='border border-gray-200 rounded-lg px-3 py-2 text-sm bg-white focus:outline-none focus:border-primary sm:ml-auto max-w-full'
					>
						{events.map((e) => (
							<option key={e.id} value={e.id}>{`${e.title} (${formatEventDate(e.date)})`}</option>
						))}
					</select>
				)}
			</div>

			{error && <p className='text-red-500 text-sm'>{error.message}</p>}
			{view === 'refunds' && <RefundsView token={token} />}
			{view !== 'refunds' && !events && !error && <p className='text-gray-500 text-sm'>Loading...</p>}
			{view !== 'refunds' && events?.length === 0 && (
				<p className='text-gray-400 text-sm'>No events with registration on this site yet.</p>
			)}
			{view === 'attendees' && event && <AttendeesView key={event.id} token={token} event={event} />}
			{view === 'door' && event && <DoorModeView key={event.id} token={token} event={event} />}
		</main>
	);
}
