import Dialog from '@mui/material/Dialog';
import { isMembersOnly, formatPrice, memberPrice } from 'libs/eventPricing';
import { addWalkIn } from 'libs/registrations';
import { useEffect, useRef, useState } from 'react';

const academicYear = () => {
	const now = new Date();
	const start = now.getMonth() + 1 >= 6 ? now.getFullYear() : now.getFullYear() - 1;
	return `${start}-${start + 1}`;
};

const input = 'border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-primary w-full';
const guestPrice = (event) => (isMembersOnly(event) ? null : (event.priceRegular ?? '0'));

export default function WalkInDialog({ open, token, event, onClose, onAdded, onExisting }) {
	const [tab, setTab] = useState('member');
	const [search, setSearch] = useState('');
	const [results, setResults] = useState([]);
	const [picked, setPicked] = useState(null);
	const [guest, setGuest] = useState({ firstName: '', lastName: '', email: '', studentId: '' });
	const [allow, setAllow] = useState(false);
	const [method, setMethod] = useState('cash');
	const [paid, setPaid] = useState(false);
	const [submitting, setSubmitting] = useState(false);
	const [error, setError] = useState(null);
	const [memberOnly, setMemberOnly] = useState(false);
	const busy = useRef(false);

	useEffect(() => {
		if (!open || tab !== 'member' || search.trim().length < 2) {
			setResults([]);
			return undefined;
		}
		const t = setTimeout(async () => {
			try {
				setError(null);
				const params = new URLSearchParams({ academicYear: academicYear(), search: search.trim() });
				const res = await fetch(`${import.meta.env.VITE_API_BASE_URL}/members?${params}`, {
					headers: { Authorization: `Bearer ${token}` },
				});
				if (!res.ok) throw new Error('Member search failed');
				setResults(await res.json());
			} catch (e) {
				setError(e.message);
			}
		}, 300);
		return () => clearTimeout(t);
	}, [search, tab, open, token]);

	const reset = () => {
		setSearch('');
		setPicked(null);
		setGuest({ firstName: '', lastName: '', email: '', studentId: '' });
		setAllow(false);
		setPaid(false);
		setError(null);
		setMemberOnly(false);
		setTab('member');
	};
	const close = () => {
		reset();
		onClose();
	};

	const price =
		tab === 'member'
			? picked && (picked.hasPayed ? memberPrice(event) : guestPrice(event))
			: (guestPrice(event) ?? (allow ? memberPrice(event) : null));
	const hasCost = price !== null && Number(price) > 0;
	const guestBlocked = tab === 'guest' && guestPrice(event) === null && !allow;
	const canSubmit =
		!submitting &&
		(tab === 'member' ? !!picked : guest.firstName.trim() && guest.lastName.trim() && !guestBlocked);

	const submit = async () => {
		if (busy.current || !canSubmit) return;
		busy.current = true;
		setSubmitting(true);
		setError(null);
		const pay = { paymentMethod: hasCost ? method : 'free', paid: hasCost && paid };
		let body;
		if (tab === 'member') {
			body = { kind: 'member', eventId: event.id, memberUserId: picked.userId, ...pay };
		} else {
			body = { kind: 'guest', eventId: event.id, firstName: guest.firstName.trim(), lastName: guest.lastName.trim(), ...pay };
			if (guest.email.trim()) body.email = guest.email.trim();
			if (guest.studentId.trim()) body.studentId = guest.studentId.trim();
			if (allow) body.allowMembersOnly = true;
		}
		try {
			onAdded(await addWalkIn(token, body));
			close();
		} catch (e) {
			if (e.code === 'ALREADY_REGISTERED' && tab === 'member') {
				const uid = picked.userId;
				close();
				onExisting(uid);
			} else if (e.code === 'MEMBER_ONLY' && tab === 'member') {
				setMemberOnly(true);
			} else {
				setError(e.message);
			}
		} finally {
			busy.current = false;
			setSubmitting(false);
		}
	};

	const addAsGuest = () => {
		setGuest((g) => ({ ...g, firstName: picked.firstName, lastName: picked.lastName }));
		setMemberOnly(false);
		setTab('guest');
	};

	return (
		<Dialog open={open} onClose={submitting ? undefined : close} fullWidth maxWidth='sm'>
			<div className='p-5 space-y-4'>
				<h2 className='text-lg font-bold text-gray-900'>Add walk-in</h2>
				<div className='flex gap-2'>
					{[['member', 'Member'], ['guest', 'Non-member']].map(([k, label]) => (
						<button
							key={k}
							type='button'
							onClick={() => {
								setTab(k);
								setError(null);
								setMemberOnly(false);
							}}
							className={`px-3 py-1.5 text-sm rounded-full border ${tab === k ? 'bg-primary text-white border-primary' : 'border-gray-200 text-gray-600'}`}
						>
							{label}
						</button>
					))}
				</div>

				{tab === 'member' ? (
					<div className='space-y-2'>
						<input
							className={input}
							placeholder='Search name, email, student ID...'
							value={search}
							onChange={(e) => {
								setSearch(e.target.value);
								setPicked(null);
								setMemberOnly(false);
							}}
						/>
						{!picked && (
							<ul className='max-h-56 overflow-y-auto divide-y divide-gray-100 border border-gray-200 rounded-lg'>
								{results.map((m) => (
									<li key={m.id}>
										<button type='button' onClick={() => setPicked(m)} className='w-full text-left px-3 py-2 hover:bg-gray-50'>
											<div className='text-sm font-medium text-gray-900'>
												{m.firstName} {m.lastName}
												{!m.hasPayed && (
													<span className='ml-2 text-xs text-red-700 bg-red-100 rounded-full px-2 py-0.5'>
														Membership unpaid
													</span>
												)}
											</div>
											<div className='text-xs text-gray-500'>
												{m.studentId} · {m.email}
											</div>
										</button>
									</li>
								))}
								{results.length === 0 && search.trim().length >= 2 && (
									<li className='px-3 py-2 text-sm text-gray-400'>No members found</li>
								)}
							</ul>
						)}
						{picked && (
							<div className='text-sm text-gray-800'>
								<strong>
									{picked.firstName} {picked.lastName}
								</strong>{' '}
								pays {price === null ? 'n/a (members only)' : formatPrice(price)}
							</div>
						)}
					</div>
				) : (
					<div className='grid grid-cols-2 gap-3'>
						<input className={input} placeholder='First name *' value={guest.firstName} onChange={(e) => setGuest({ ...guest, firstName: e.target.value })} />
						<input className={input} placeholder='Last name *' value={guest.lastName} onChange={(e) => setGuest({ ...guest, lastName: e.target.value })} />
						<input className={input} placeholder='Email (optional)' value={guest.email} onChange={(e) => setGuest({ ...guest, email: e.target.value })} />
						<input className={input} placeholder='Student ID (optional)' value={guest.studentId} onChange={(e) => setGuest({ ...guest, studentId: e.target.value })} />
						<div className='col-span-2 text-sm text-gray-800'>
							Price: {price === null ? 'n/a' : formatPrice(price)}
						</div>
						{isMembersOnly(event) && (
							<label className='col-span-2 flex items-center gap-2 text-sm bg-amber-50 text-amber-800 rounded-lg px-3 py-2'>
								<input type='checkbox' checked={allow} onChange={(e) => setAllow(e.target.checked)} />
								This event is for members only. Allow anyway
							</label>
						)}
					</div>
				)}

				{hasCost && (
					<div className='flex flex-wrap items-center gap-4 text-sm'>
						{['cash', 'interac'].map((m) => (
							<label key={m} className='flex items-center gap-1 capitalize'>
								<input type='radio' name='walkin-method' checked={method === m} onChange={() => setMethod(m)} />
								{m}
							</label>
						))}
						<label className='flex items-center gap-1'>
							<input type='checkbox' checked={paid} onChange={(e) => setPaid(e.target.checked)} />
							Paid now
						</label>
					</div>
				)}

				{memberOnly && (
					<div className='text-sm bg-amber-50 text-amber-800 rounded-lg px-3 py-2'>
						Their membership is unpaid and this event is members only.{' '}
						<button type='button' onClick={addAsGuest} className='underline font-semibold'>
							Add as non-member anyway
						</button>
					</div>
				)}
				{error && <p className='text-red-600 text-sm'>{error}</p>}

				<div className='flex justify-end gap-2'>
					<button type='button' onClick={close} disabled={submitting} className='px-4 py-2 text-sm border border-gray-200 rounded-lg'>
						Cancel
					</button>
					<button
						type='button'
						onClick={submit}
						disabled={!canSubmit}
						className='px-4 py-2 text-sm text-white bg-primary rounded-lg disabled:opacity-50'
					>
						{submitting ? 'Adding...' : 'Add walk-in'}
					</button>
				</div>
			</div>
		</Dialog>
	);
}
