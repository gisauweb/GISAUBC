import { MapPinIcon } from '@heroicons/react/24/solid';
import { useMyRegistrations } from 'hooks/useRegistrations';
import { formatEventDate } from 'libs/datetime';
import { FINANCE_EMAIL, money, paymentLabel, refundMailto } from 'libs/eventPricing';
import { useState } from 'react';
import CancelSignupDialog from 'shared/components/CancelSignupDialog';

function Status({ row, name }) {
	if (row.status === 'confirmed') return paymentLabel(row);
	const amount = money(Number(row.amountDue));
	if (row.refundStatus === 'requested') {
		return (
			<>
				Cancelled:{' '}
				<a href={refundMailto(row.event.title, name)} className='underline font-semibold'>
					email {FINANCE_EMAIL} to get your {amount} refund
				</a>
			</>
		);
	}
	if (row.refundStatus === 'refunded') return 'Cancelled: refunded';
	if (row.refundStatus === 'declined') {
		return `Cancelled: refund declined${row.refundNote ? ` (${row.refundNote})` : ''}`;
	}
	return 'Cancelled';
}

export default function MyEvents({ account, token, hideWhenEmpty = false }) {
	const { registrations, loading, error, mutate } = useMyRegistrations(token);
	const [cancelTarget, setCancelTarget] = useState(null);
	const name = `${account.firstName} ${account.lastName}`.trim();

	if (hideWhenEmpty && (loading || error || !registrations?.length)) return null;

	return (
		<div className='bg-games-box rounded-2xl w-full p-6 sm:p-8'>
			<h2 className='text-2xl font-bold font-oswald text-games-red mb-5'>My Events</h2>

			{error && <p className='text-sm text-red-500'>Failed to load your events.</p>}
			{!loading && !error && registrations.length === 0 && (
				<p className='text-sm text-gray-400 text-center py-4'>You haven&apos;t signed up for any events yet.</p>
			)}

			<div className='flex flex-col gap-4'>
				{registrations.map((row) => (
					<div
						key={row.id}
						className='bg-white border border-gray-100 rounded-2xl shadow-sm overflow-hidden flex flex-col sm:flex-row'
					>
						<img src={row.event.coverImage} alt={row.event.title} className='w-full h-32 sm:h-auto sm:w-36 object-cover' />
						<div className='flex-1 p-5 flex flex-col gap-2'>
							<h3 className='text-base sm:text-lg font-bold text-gray-900'>{row.event.title}</h3>
							<p className='text-sm text-gray-600'>{formatEventDate(row.event.date)}</p>
							<p className='text-sm text-gray-600 flex items-center gap-1'>
								<MapPinIcon className='w-3 h-3' />
								{row.event.location}
							</p>
							{Number(row.amountDue) > 0 && <p className='text-sm text-gray-600'>{money(Number(row.amountDue))}</p>}
							<p className='text-sm font-semibold text-gray-800'>
								<Status row={row} name={name} />
							</p>
							{row.status === 'confirmed' && new Date(row.event.date) > new Date() && (
								<button
									type='button'
									onClick={() => setCancelTarget(row)}
									className='self-start text-xs px-4 py-2 rounded-full font-semibold border border-gray-300 text-gray-700 hover:bg-gray-50'
								>
									Cancel signup
								</button>
							)}
						</div>
					</div>
				))}
			</div>

			<CancelSignupDialog
				registration={cancelTarget}
				title={cancelTarget?.event.title}
				name={name}
				token={token}
				onClose={() => setCancelTarget(null)}
				onCancelled={mutate}
			/>
		</div>
	);
}
