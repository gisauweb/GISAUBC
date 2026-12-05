import { downloadCsv, slug, today, toCsv } from 'libs/csv';
import { useState } from 'react';
import RegistrationRow, { isPaid, owed } from './RegistrationRow';
import useAdminRegistrations from './useAdminRegistrations';

const interacToVerify = (r) =>
	r.status === 'confirmed' && r.paymentMethod === 'interac' && r.paymentStatus === 'unpaid' && !!r.paymentProofUrl;

const FILTERS = [
	['all', 'All active', (r) => r.status === 'confirmed'],
	['interac', 'Interac to verify', interacToVerify],
	[
		'cash',
		'Cash owing',
		(r) => r.status === 'confirmed' && r.paymentMethod === 'cash' && r.paymentStatus === 'unpaid' && Number(r.amountDue) > 0,
	],
	['notin', 'Not checked in', (r) => r.status === 'confirmed' && !r.checkedInAt],
	['walkin', 'Walk-ins', (r) => r.status === 'confirmed' && r.isWalkIn],
	['cancelled', 'Cancelled', (r) => r.status === 'cancelled'],
];

const answerOf = (r, q) => {
	const v = r.answers?.find((a) => a.questionId === q.id)?.value;
	return Array.isArray(v) ? v.join('; ') : v;
};

const columns = (event) => [
	{ header: 'First name', value: (r) => r.firstName },
	{ header: 'Last name', value: (r) => r.lastName },
	{ header: 'Email', value: (r) => r.email },
	{ header: 'Student ID', value: (r) => r.studentId },
	{ header: 'Member at signup', value: (r) => (r.isMember ? 'Yes' : 'No') },
	{ header: 'Member now', value: (r) => (r.liveIsMember ? 'Yes' : 'No') },
	{ header: 'Walk-in', value: (r) => (r.isWalkIn ? 'Yes' : 'No') },
	{ header: 'Amount due', value: (r) => r.amountDue },
	{ header: 'Payment method', value: (r) => r.paymentMethod },
	{ header: 'Payment status', value: (r) => r.paymentStatus },
	{ header: 'Payment confirmed at', value: (r) => r.paymentConfirmedAt },
	{ header: 'Proof URL', value: (r) => r.paymentProofUrl },
	{ header: 'Checked in at', value: (r) => r.checkedInAt },
	{ header: 'Signed up at', value: (r) => r.createdAt },
	{ header: 'Status', value: (r) => r.status },
	{ header: 'Refund status', value: (r) => r.refundStatus },
	{ header: 'Refund note', value: (r) => r.refundNote },
	...(event.registrationQuestions ?? []).map((q) => ({ header: q.label, value: (r) => answerOf(r, q) })),
];

function Stat({ label, value }) {
	return (
		<div className='bg-white border border-gray-200 rounded-lg px-3 py-2'>
			<div className='text-lg font-bold text-gray-900'>{value}</div>
			<div className='text-xs text-gray-500'>{label}</div>
		</div>
	);
}

export default function AttendeesView({ token, event }) {
	const [filter, setFilter] = useState('all');
	const [search, setSearch] = useState('');
	const { rows, error, patch } = useAdminRegistrations(token, event.id, filter === 'cancelled');

	if (error) return <p className='text-red-500 text-sm'>{error.message}</p>;
	if (!rows) return <p className='text-gray-500 text-sm'>Loading...</p>;

	const active = rows.filter((r) => r.status === 'confirmed');
	const sum = (list) => list.reduce((n, r) => n + Number(r.amountDue), 0);
	const q = search.trim().toLowerCase();
	const test = FILTERS.find((f) => f[0] === filter)[2];
	const shown = rows.filter(
		(r) =>
			test(r) &&
			(!q || [`${r.firstName} ${r.lastName}`, r.email, r.studentId].some((v) => v?.toLowerCase().includes(q))),
	);

	const exportCsv = () =>
		downloadCsv(`${slug(event.title)}-signups-${today()}.csv`, toCsv(shown, columns(event)));

	return (
		<div className='space-y-4'>
			<div className='grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-2'>
				<Stat label='Signed up' value={event.capacity ? `${active.length} / ${event.capacity}` : active.length} />
				<Stat label='Checked in' value={active.filter((r) => r.checkedInAt).length} />
				<Stat label='Collected' value={`$${sum(active.filter(isPaid)).toFixed(2)}`} />
				<Stat label='Owed' value={`$${active.reduce((n, r) => n + owed(r), 0).toFixed(2)}`} />
				<Stat label='Interac to verify' value={active.filter(interacToVerify).length} />
				<Stat label='Refunds requested' value={rows.filter((r) => r.refundStatus === 'requested').length} />
			</div>

			<div className='flex flex-wrap gap-2 items-center'>
				{FILTERS.map(([key, label]) => (
					<button
						key={key}
						type='button'
						onClick={() => setFilter(key)}
						className={`px-3 py-1.5 text-sm rounded-full border ${filter === key ? 'bg-primary text-white border-primary' : 'border-gray-200 bg-white text-gray-600'}`}
					>
						{label}
					</button>
				))}
				<input
					type='text'
					placeholder='Search name, email, student ID...'
					value={search}
					onChange={(e) => setSearch(e.target.value)}
					className='border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-primary w-64'
				/>
				<button type='button' onClick={exportCsv} className='ml-auto px-3 py-2 text-sm border border-gray-200 rounded-lg bg-white'>
					Export CSV
				</button>
			</div>

			<div className='space-y-3'>
				{shown.length === 0 && <p className='text-gray-400 text-sm py-6 text-center'>No signups match.</p>}
				{shown.map((r) => (
					<RegistrationRow key={r.id} r={r} event={event} token={token} patch={patch} />
				))}
			</div>
		</div>
	);
}
