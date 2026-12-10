import { formatEventDate } from 'libs/datetime';
import { formatPrice, memberPrice } from 'libs/eventPricing';
import { resendConfirmation } from 'libs/registrations';
import { useState } from 'react';

export const fullName = (r) => `${r.firstName} ${r.lastName}`.trim();
export const isPaid = (r) => r.paymentStatus === 'paid_cash' || r.paymentStatus === 'paid_interac';
export const owed = (r) => (r.status === 'confirmed' && r.paymentStatus === 'unpaid' ? Number(r.amountDue) : 0);
export const notEmailed = (r) => r.status === 'confirmed' && !!r.email && !r.isWalkIn && !r.confirmationEmailSentAt;

const PAYMENT_LABEL = { unpaid: 'Unpaid', paid_cash: 'Paid (cash)', paid_interac: 'Paid (Interac)', refunded: 'Refunded' };
const REFUND_LABEL = { requested: 'Refund requested', refunded: 'Refunded', declined: 'Refund declined' };

function Badge({ tone = 'gray', children }) {
	const tones = {
		gray: 'bg-gray-100 text-gray-700',
		green: 'bg-green-100 text-green-700',
		blue: 'bg-blue-100 text-blue-700',
		amber: 'bg-amber-100 text-amber-800',
		red: 'bg-red-100 text-red-700',
	};
	return <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${tones[tone]}`}>{children}</span>;
}

// Member badge plus the D1 flags; onMemberPrice shows the "charge member price" button.
export function Flags({ r, event, onMemberPrice }) {
	return (
		<>
			<Badge tone={r.isMember ? 'green' : 'gray'}>{r.isMember ? 'Member' : 'Non-member'}</Badge>
			{r.status === 'confirmed' && !r.isMember && r.liveIsMember && Number(r.amountDue) !== Number(memberPrice(event)) && (
				<span className='inline-flex items-center gap-1 text-xs text-amber-800 bg-amber-50 rounded-full px-2 py-0.5'>
					Now a member: charge member price?
					{onMemberPrice && (
						<button
							type='button'
							onClick={() => onMemberPrice(memberPrice(event))}
							className='underline font-semibold'
						>
							Set {formatPrice(memberPrice(event))}
						</button>
					)}
				</span>
			)}
			{r.liveMembershipUnpaid && <Badge tone='red'>Membership unpaid</Badge>}
		</>
	);
}

const btn = 'px-3 py-1.5 text-xs font-medium border border-gray-200 rounded-lg hover:bg-gray-50 disabled:opacity-50';

export default function RegistrationRow({ r, event, token, patch, refresh }) {
	const [busy, setBusy] = useState(false);
	const run = async (body) => {
		setBusy(true);
		await patch(r.id, body);
		setBusy(false);
	};

	const cancel = () => {
		const msg = isPaid(r)
			? `Cancel ${fullName(r)}? This will add a refund request to the Refunds tab.`
			: `Cancel ${fullName(r)}'s signup?`;
		if (window.confirm(msg)) run({ status: 'cancelled' });
	};
	const editAmount = () => {
		const v = window.prompt('New amount due ($)', r.amountDue);
		if (v !== null) run({ amountDue: v.trim() });
	};
	const resend = async () => {
		setBusy(true);
		try {
			await resendConfirmation(token, r.id);
			window.alert('Email sent');
			refresh();
		} catch (e) {
			window.alert(e.message);
		}
		setBusy(false);
	};

	const active = r.status === 'confirmed';
	const amount = Number(r.amountDue);

	return (
		<div
			id={`reg-${r.id}`}
			className='bg-white border border-gray-200 rounded-xl p-4'
		>
			<div className='flex flex-wrap items-start justify-between gap-2'>
				<div className='min-w-0'>
					<div className='font-semibold text-gray-900'>{fullName(r)}</div>
					<div className='text-xs text-gray-500'>
						{r.email || 'No email'}
						{r.studentId && <span className='ml-2 font-mono'>{r.studentId}</span>}
					</div>
				</div>
				<div className='text-right text-sm'>
					<div className='font-semibold text-gray-900'>{amount === 0 ? 'Free' : formatPrice(r.amountDue)}</div>
					{amount > 0 && <div className='text-xs text-gray-500'>{PAYMENT_LABEL[r.paymentStatus]}</div>}
				</div>
			</div>

			<div className='flex flex-wrap items-center gap-1.5 mt-2'>
				<Flags r={r} event={event} onMemberPrice={(price) => run({ amountDue: price })} />
				{r.isWalkIn && <Badge tone='blue'>Walk-in</Badge>}
				{notEmailed(r) && <Badge tone='amber'>Not emailed</Badge>}
				{r.refundStatus !== 'none' && (
					<Badge tone={r.refundStatus === 'requested' ? 'amber' : 'gray'}>{REFUND_LABEL[r.refundStatus]}</Badge>
				)}
				{r.checkedInAt && <Badge tone='green'>Checked in</Badge>}
				{!active && <Badge tone='red'>Cancelled {r.cancelledAt && formatEventDate(r.cancelledAt)}</Badge>}
			</div>

			{r.paymentProofUrl && (
				<a href={r.paymentProofUrl} target='_blank' rel='noreferrer' className='inline-block mt-2'>
					<img src={r.paymentProofUrl} alt='Payment proof' className='h-16 w-16 object-cover rounded border border-gray-200' />
				</a>
			)}

			{r.answers?.length > 0 && (
				<details className='mt-2 text-sm'>
					<summary className='cursor-pointer text-gray-500 text-xs'>Answers ({r.answers.length})</summary>
					<dl className='mt-1 space-y-1'>
						{r.answers.map((a) => (
							<div key={a.questionId}>
								<dt className='text-xs text-gray-500'>{a.label}</dt>
								<dd className='text-gray-800 break-words'>
									{Array.isArray(a.value) ? a.value.join(', ') : String(a.value)}
								</dd>
							</div>
						))}
					</dl>
				</details>
			)}

			<div className='flex flex-wrap gap-2 mt-3'>
				{active ? (
					<>
						<button type='button' disabled={busy} className={btn} onClick={() => run({ checkedIn: !r.checkedInAt })}>
							{r.checkedInAt ? 'Undo' : 'Check in'}
						</button>
						{amount > 0 && r.paymentStatus !== 'paid_cash' && (
							<button type='button' disabled={busy} className={btn} onClick={() => run({ paymentStatus: 'paid_cash' })}>
								Took cash
							</button>
						)}
						{amount > 0 && r.paymentStatus !== 'paid_interac' && (
							<button type='button' disabled={busy} className={btn} onClick={() => run({ paymentStatus: 'paid_interac' })}>
								Interac verified
							</button>
						)}
						{isPaid(r) && (
							<button type='button' disabled={busy} className={btn} onClick={() => run({ paymentStatus: 'unpaid' })}>
								Mark unpaid
							</button>
						)}
						<button type='button' disabled={busy} className={btn} onClick={editAmount}>
							Edit amount
						</button>
						<button type='button' disabled={busy} className={`${btn} text-red-600`} onClick={cancel}>
							Cancel
						</button>
					</>
				) : (
					<button type='button' disabled={busy} className={btn} onClick={() => run({ status: 'confirmed' })}>
						Restore
					</button>
				)}
				{active && r.email && (
					<button type='button' disabled={busy} className={btn} onClick={resend}>
						Resend email
					</button>
				)}
			</div>
		</div>
	);
}
