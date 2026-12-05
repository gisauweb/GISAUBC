import { downloadCsv, today, toCsv } from 'libs/csv';
import { formatEventDate } from 'libs/datetime';
import { formatPrice } from 'libs/eventPricing';
import { adminUpdateRegistration, getRefunds } from 'libs/registrations';
import { useState } from 'react';
import useSWR from 'swr';
import RefundDialog from './RefundDialog';
import { fullName } from './RegistrationRow';

const FILTERS = [
	['requested', 'Requested'],
	['refunded', 'Refunded'],
	['declined', 'Declined'],
	['all', 'All'],
];

const columns = [
	{ header: 'First name', value: (r) => r.firstName },
	{ header: 'Last name', value: (r) => r.lastName },
	{ header: 'Email', value: (r) => r.email },
	{ header: 'Event', value: (r) => r.eventTitle },
	{ header: 'Event date', value: (r) => r.eventDate },
	{ header: 'Amount', value: (r) => r.amountDue },
	{ header: 'Payment method', value: (r) => r.paymentMethod },
	{ header: 'Payment status', value: (r) => r.paymentStatus },
	{ header: 'Proof URL', value: (r) => r.paymentProofUrl },
	{ header: 'Cancelled at', value: (r) => r.cancelledAt },
	{ header: 'Refund status', value: (r) => r.refundStatus },
	{ header: 'Resolved by', value: (r) => r.resolvedByName },
	{ header: 'Resolved at', value: (r) => r.refundResolvedAt },
	{ header: 'Note', value: (r) => r.refundNote },
];

const btn = 'px-3 py-1.5 text-xs font-medium border border-gray-200 rounded-lg hover:bg-gray-50 disabled:opacity-50';

const daysWaiting = (r) => Math.floor((Date.now() - new Date(r.refundRequestedAt ?? r.cancelledAt)) / 86400000);

export default function RefundsView({ token }) {
	const [filter, setFilter] = useState('requested');
	const [dialog, setDialog] = useState(null);
	const [copied, setCopied] = useState(null);
	const { data: rows, error, mutate } = useSWR(['admin-refunds', filter, token], ([, s, t]) => getRefunds(t, s));
	const { data: requested, mutate: mutateRequested } = useSWR(['admin-refunds', 'requested', token], ([, s, t]) =>
		getRefunds(t, s),
	);
	const refresh = () => Promise.all([mutate(), mutateRequested()]);

	const reopen = async (r) => {
		try {
			await adminUpdateRegistration(token, r.id, { refund: { action: 'reopen' } });
			refresh();
		} catch (e) {
			window.alert(e.message);
		}
	};
	const copyEmail = (r) =>
		navigator.clipboard
			.writeText(r.email)
			.then(() => {
				setCopied(r.id);
				setTimeout(() => setCopied(null), 1500);
			})
			.catch(() => window.alert('Could not copy. Select the email and copy it manually.'));

	return (
		<div className='space-y-4'>
			<div className='flex flex-wrap gap-2 items-center'>
				{FILTERS.map(([key, label]) => (
					<button
						key={key}
						type='button'
						onClick={() => setFilter(key)}
						className={`px-3 py-1.5 text-sm rounded-full border ${filter === key ? 'bg-primary text-white border-primary' : 'border-gray-200 bg-white text-gray-600'}`}
					>
						{label}
						{key === 'requested' && requested ? ` (${requested.length})` : ''}
					</button>
				))}
				<button
					type='button'
					disabled={!rows?.length}
					onClick={() => downloadCsv(`refunds-${filter}-${today()}.csv`, toCsv(rows, columns))}
					className='ml-auto px-3 py-2 text-sm border border-gray-200 rounded-lg bg-white disabled:opacity-50'
				>
					Export CSV
				</button>
			</div>

			{error && <p className='text-red-500 text-sm'>{error.message}</p>}
			{!rows && !error && <p className='text-gray-500 text-sm'>Loading...</p>}
			{rows?.length === 0 && <p className='text-gray-400 text-sm py-6 text-center'>No refunds here.</p>}

			<div className='space-y-3'>
				{rows?.map((r) => (
					<div key={r.id} className='bg-white border border-gray-200 rounded-xl p-4 text-sm'>
						<div className='flex flex-wrap justify-between gap-2'>
							<div>
								<div className='font-semibold text-gray-900'>{fullName(r)}</div>
								<div className='text-xs text-gray-500 flex items-center gap-2'>
									{r.email || 'No email'}
									{r.email && (
										<button type='button' onClick={() => copyEmail(r)} className='underline'>
											{copied === r.id ? 'Copied' : 'Copy email'}
										</button>
									)}
								</div>
							</div>
							<div className='text-right'>
								<div className='font-semibold'>{formatPrice(r.amountDue)}</div>
								<div className='text-xs text-gray-500 capitalize'>{r.paymentMethod}</div>
							</div>
						</div>
						<div className='mt-2 text-gray-700'>
							{r.eventTitle} <span className='text-gray-400'>{formatEventDate(r.eventDate)}</span>
						</div>
						<div className='mt-1 text-xs text-gray-500 flex flex-wrap gap-x-4 gap-y-1'>
							<span>Status: {r.paymentStatus}</span>
							{r.paymentProofUrl && (
								<a href={r.paymentProofUrl} target='_blank' rel='noreferrer' className='underline'>
									Proof
								</a>
							)}
							<span>Cancelled {r.cancelledAt && formatEventDate(r.cancelledAt)}</span>
							{r.refundStatus === 'requested' && <span className='text-amber-700 font-medium'>Waiting {daysWaiting(r)} {daysWaiting(r) === 1 ? 'day' : 'days'}</span>}
						</div>
						{r.refundStatus !== 'requested' && (
							<div className='mt-1 text-xs text-gray-600'>
								{r.refundStatus === 'refunded' ? 'Refunded' : 'Declined'}
								{r.resolvedByName && ` by ${r.resolvedByName}`}
								{r.refundResolvedAt && ` on ${formatEventDate(r.refundResolvedAt)}`}
								{r.refundNote && `: ${r.refundNote}`}
							</div>
						)}
						<div className='flex gap-2 mt-3'>
							{r.refundStatus === 'requested' ? (
								<>
									<button type='button' className={btn} onClick={() => setDialog({ row: r, action: 'refunded' })}>
										Mark refunded
									</button>
									<button type='button' className={`${btn} text-red-600`} onClick={() => setDialog({ row: r, action: 'declined' })}>
										Decline
									</button>
								</>
							) : (
								<button type='button' className={btn} onClick={() => reopen(r)}>
									Reopen
								</button>
							)}
						</div>
					</div>
				))}
			</div>

			{dialog && <RefundDialog token={token} {...dialog} onClose={() => setDialog(null)} onDone={refresh} />}
		</div>
	);
}
