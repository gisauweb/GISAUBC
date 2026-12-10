import { formatPrice } from 'libs/eventPricing';
import { useRef, useState } from 'react';
import { Flags, fullName, isPaid, owed } from './RegistrationRow';
import useAdminRegistrations from './useAdminRegistrations';
import WalkInDialog from './WalkInDialog';

const big = 'px-4 py-3 text-base font-semibold rounded-xl disabled:opacity-50';

function DoorRow({ r, event, patch, refocus, highlight }) {
	const [busy, setBusy] = useState(false);
	const run = async (body) => {
		setBusy(true);
		await patch(r.id, body);
		setBusy(false);
		refocus();
	};
	const due = owed(r);
	const proofSent = due > 0 && r.paymentMethod === 'interac' && !!r.paymentProofUrl;

	return (
		<li id={`reg-${r.id}`} className={`bg-white border rounded-xl p-3 ${highlight ? 'border-primary ring-2 ring-primary/30' : 'border-gray-200'}`}>
			<div className='flex items-start justify-between gap-3'>
				<div className='min-w-0'>
					<div className='text-lg font-semibold text-gray-900'>{fullName(r)}</div>
					<div className='flex flex-wrap items-center gap-1.5 mt-1'>
						<Flags r={r} event={event} onMemberPrice={(price) => run({ amountDue: price })} />
					</div>
				</div>
				<div className={`text-right shrink-0 ${due > 0 ? `text-2xl font-bold ${proofSent ? 'text-amber-700' : 'text-red-600'}` : 'text-base font-semibold text-gray-500'}`}>
					{due > 0 ? formatPrice(r.amountDue) : isPaid(r) ? 'Paid' : 'Free'}
				</div>
			</div>
			{proofSent && (
				<p className='mt-2 text-sm bg-amber-50 text-amber-800 rounded-lg px-3 py-2'>
					<strong>Interac sent, not verified.</strong>{' '}
					<a href={r.paymentProofUrl} target='_blank' rel='noreferrer' className='underline'>
						View screenshot
					</a>
				</p>
			)}
			<div className='flex flex-wrap gap-2 mt-3'>
				{r.checkedInAt ? (
					<button type='button' disabled={busy} onClick={() => run({ checkedIn: false })} className={`${big} flex-1 border border-gray-300 text-gray-700`}>
						Undo
					</button>
				) : (
					<button type='button' disabled={busy} onClick={() => run({ checkedIn: true })} className={`${big} flex-1 bg-primary text-white`}>
						Check in
					</button>
				)}
				{proofSent && (
					<button
						type='button'
						disabled={busy}
						onClick={() => run({ paymentStatus: 'paid_interac' })}
						className={`${big} flex-1 bg-green-600 text-white`}
					>
						Interac verified
					</button>
				)}
				{due > 0 && !proofSent && (
					<button
						type='button'
						disabled={busy}
						onClick={() => run({ paymentStatus: 'paid_cash', ...(!r.checkedInAt && { checkedIn: true }) })}
						className={`${big} flex-1 bg-green-600 text-white`}
					>
						Took cash {formatPrice(r.amountDue)}
					</button>
				)}
			</div>
		</li>
	);
}

export default function DoorModeView({ token, event }) {
	const [search, setSearch] = useState('');
	const [dialog, setDialog] = useState(false);
	const [highlight, setHighlight] = useState(null);
	const inputRef = useRef(null);
	const { rows, error, patch, merge, mutate } = useAdminRegistrations(token, event.id, false, 15000);
	const refocus = () => inputRef.current?.focus();

	if (error && !rows) return <p className='text-red-500 text-sm'>{error.message}</p>;
	if (!rows) return <p className='text-gray-500 text-sm'>Loading...</p>;

	const active = rows.filter((r) => r.status === 'confirmed');
	const q = search.trim().toLowerCase();
	const matches = active.filter(
		(r) => !q || [fullName(r), r.email, r.studentId].some((v) => v?.toLowerCase().includes(q)),
	);
	const waiting = matches.filter((r) => !r.checkedInAt);
	const done = matches.filter((r) => r.checkedInAt);
	const checkedIn = active.filter((r) => r.checkedInAt).length;

	const showExisting = (memberUserId) => {
		const row = active.find((r) => r.memberId === memberUserId);
		if (!row) return;
		setSearch('');
		setHighlight(row.id);
		setTimeout(() => document.getElementById(`reg-${row.id}`)?.scrollIntoView({ block: 'center' }), 100);
	};

	const rowProps = { event, patch, refocus };

	return (
		<div className='max-w-xl mx-auto'>
			<div className='sticky top-0 z-10 bg-gray-50 pb-3 space-y-2'>
				<div className='flex items-center justify-between'>
					<div className='text-xl font-bold text-gray-900'>
						Checked in {checkedIn} / {active.length}
					</div>
					<button type='button' onClick={() => setDialog(true)} className={`${big} bg-primary text-white`}>
						+ Walk-in
					</button>
				</div>
				<input
					ref={inputRef}
					// eslint-disable-next-line jsx-a11y/no-autofocus
					autoFocus
					type='search'
					placeholder='Search name, email, student ID'
					value={search}
					onChange={(e) => {
						setSearch(e.target.value);
						setHighlight(null);
					}}
					className='w-full border-2 border-gray-300 rounded-xl px-4 py-3 text-lg focus:outline-none focus:border-primary'
				/>
				{error && (
					<p role='status' className='text-sm text-amber-800'>
						Couldn&apos;t refresh. Showing the last list.
					</p>
				)}
			</div>

			<ul className='space-y-3'>
				{waiting.map((r) => (
					<DoorRow key={r.id} r={r} highlight={highlight === r.id} {...rowProps} />
				))}
			</ul>
			{waiting.length === 0 && <p className='text-gray-400 text-center py-6'>Nobody waiting.</p>}

			{done.length > 0 && (
				<>
					<h2 className='mt-6 mb-2 font-semibold text-gray-700'>Checked in ({done.length})</h2>
					<ul className='space-y-3'>
						{done.map((r) => (
							<DoorRow key={r.id} r={r} highlight={highlight === r.id} {...rowProps} />
						))}
					</ul>
				</>
			)}

			<WalkInDialog
				open={dialog}
				token={token}
				event={event}
				onClose={() => {
					setDialog(false);
					setTimeout(refocus, 0);
				}}
				onAdded={async (reg) => {
					await merge(reg);
					mutate();
				}}
				onExisting={showExisting}
			/>
		</div>
	);
}
