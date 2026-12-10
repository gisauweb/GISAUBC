import { useState } from 'react';
import { formatPrice, isMembersOnly, memberPrice } from 'libs/eventPricing';
import { isoToLocalInput, localInputToIso } from 'libs/datetime';
import QuestionBuilder, { withIds } from './QuestionBuilder';

const input = 'border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-primary w-full';
const MODES = [
	['external', 'Google Form', 'Send people to an existing form link.'],
	['internal', 'Website signup', 'People sign up on this site; you see them under Event Registrations.'],
	['none', 'No signup', 'Listing only, no signup button.'],
];

function Field({ label, error, hint, children }) {
	return (
		<div className='flex flex-col gap-1'>
			<span className='text-xs font-medium text-gray-400 uppercase tracking-wide'>{label}</span>
			{children}
			{hint && <p className='text-xs text-gray-400'>{hint}</p>}
			{error && <p className='text-xs text-red-500'>{error}</p>}
		</div>
	);
}

const pricePreview = (priceMember, priceRegular) => {
	const e = { priceMember: priceMember.trim() || null, priceRegular: priceRegular.trim() || null };
	if (e.priceMember === null) return `${e.priceRegular === null ? 'Free' : formatPrice(e.priceRegular)} for everyone`;
	if (isMembersOnly(e)) return `Members only, ${formatPrice(e.priceMember).toLowerCase()}`;
	if (Number(e.priceMember) === 0 && Number(e.priceRegular) === 0) return 'Free for everyone';
	return `Members ${formatPrice(memberPrice(e))}, non-members ${formatPrice(e.priceRegular)}`;
};

// post is null when creating. save(payload) resolves with the saved post and rejects with { message, details }.
export default function EventForm({ post, save, onClose, onSaved }) {
	const creating = !post;
	const [form, setForm] = useState(() => ({
		type: 'event',
		title: '',
		description: '',
		location: '',
		coverImage: '',
		status: 'draft',
		registrationMode: 'internal',
		registrationLink: '',
		priceMember: '',
		priceRegular: '',
		capacity: '',
		...(post && Object.fromEntries(Object.entries(post).map(([k, v]) => [k, v ?? '']))),
		date: isoToLocalInput(post?.date),
		registrationOpensAt: isoToLocalInput(post?.registrationOpensAt),
		registrationClosesAt: isoToLocalInput(post?.registrationClosesAt),
		registrationQuestions: post?.registrationQuestions ?? [],
	}));
	const [saving, setSaving] = useState(false);
	const [error, setError] = useState(null);
	const [errors, setErrors] = useState({});
	const [saved, setSaved] = useState(false);

	const set = (field, value) => {
		setSaved(false);
		setForm((f) => ({ ...f, [field]: value }));
	};
	const bind = (field) => ({ value: form[field], onChange: (e) => set(field, e.target.value) });
	const internal = form.registrationMode === 'internal';

	const handleSave = async () => {
		const trimmed = (s) => String(s).trim() || null;
		const questions = withIds(form.registrationQuestions);
		const payload = {
			title: form.title.trim(),
			description: form.description,
			date: localInputToIso(form.date),
			location: form.location.trim(),
			coverImage: trimmed(form.coverImage),
			status: form.status,
			registrationMode: form.registrationMode,
			priceMember: trimmed(form.priceMember),
			priceRegular: trimmed(form.priceRegular),
			...(creating && { type: form.type }),
			...(form.registrationMode === 'external' && { registrationLink: trimmed(form.registrationLink) }),
			...(internal && {
				capacity: form.capacity === '' ? null : Number(form.capacity),
				registrationOpensAt: localInputToIso(form.registrationOpensAt),
				registrationClosesAt: localInputToIso(form.registrationClosesAt),
				registrationQuestions: questions.map(({ options, ...q }) => ({
					...q,
					label: q.label.trim(),
					...(options && { options: options.map((o) => o.trim()).filter(Boolean) }),
				})),
			}),
		};
		set('registrationQuestions', questions);
		setSaving(true);
		setError(null);
		setErrors({});
		try {
			onSaved(await save(payload));
			setSaved(true);
		} catch (e) {
			setError(e.message);
			setErrors(e.details ?? {});
		} finally {
			setSaving(false);
		}
	};

	return (
		<aside className='flex flex-col h-full border-l border-gray-200 bg-white'>
			<header className='flex items-center justify-between px-5 py-4 border-b border-gray-100 shrink-0'>
				<h2 className='font-bold text-gray-900'>{creating ? 'New event' : post.title}</h2>
				<button
					type='button'
					onClick={onClose}
					className='text-gray-400 hover:text-gray-700 text-xl leading-none'
				>
					&times;
				</button>
			</header>
			<div className='flex-1 overflow-y-auto px-5 py-4 space-y-4'>
				{creating && (
					<Field label='Type' error={errors.type}>
						<select
							value={form.type}
							onChange={(e) => {
								set('type', e.target.value);
								set('registrationMode', e.target.value === 'event' ? 'internal' : 'external');
							}}
							className={`${input} bg-white`}
						>
							<option value='event'>Event</option>
							<option value='rantangan'>Rantangan</option>
						</select>
					</Field>
				)}
				<Field label='Title' error={errors.title}>
					<input type='text' {...bind('title')} className={input} />
				</Field>
				<Field label='Description' error={errors.description}>
					<textarea rows={4} {...bind('description')} className={input} />
				</Field>
				<Field
					label='Date and time'
					error={errors.date}
					hint="Times are in your computer's time zone (Vancouver)."
				>
					<input type='datetime-local' {...bind('date')} className={input} />
				</Field>
				<Field label='Location' error={errors.location}>
					<input type='text' {...bind('location')} className={input} />
				</Field>
				<Field label='Cover image URL' error={errors.coverImage}>
					<input type='text' {...bind('coverImage')} className={input} />
				</Field>
				<Field label='Status' error={errors.status} hint='Drafts are not visible to the public.'>
					<select {...bind('status')} className={`${input} bg-white`}>
						<option value='draft'>Draft</option>
						<option value='published'>Published</option>
					</select>
				</Field>
				<Field label='Signup mode' error={errors.registrationMode}>
					<div className='space-y-1.5'>
						{MODES.map(([value, label, help]) => (
							<label key={value} className='flex items-start gap-2 text-sm'>
								<input
									type='radio'
									name='registrationMode'
									checked={form.registrationMode === value}
									onChange={() => set('registrationMode', value)}
									className='mt-1 accent-primary'
								/>
								<span>
									<strong>{label}</strong> <span className='text-gray-500'>{help}</span>
								</span>
							</label>
						))}
					</div>
				</Field>
				{form.registrationMode === 'external' && (
					<Field label='Google Form link' error={errors.registrationLink}>
						<input type='text' {...bind('registrationLink')} className={input} />
					</Field>
				)}
				<div className='grid grid-cols-2 gap-3'>
					<Field label='Member price ($)' error={errors.priceMember}>
						<input type='text' inputMode='decimal' {...bind('priceMember')} className={input} />
					</Field>
					<Field label='Non-member price ($)' error={errors.priceRegular}>
						<input type='text' inputMode='decimal' {...bind('priceRegular')} className={input} />
					</Field>
				</div>
				<p className='text-xs text-gray-500 -mt-2'>
					Blank means not set. Listing shows:
					<strong>{pricePreview(form.priceMember, form.priceRegular)}</strong>
				</p>
				{internal && (
					<>
						<Field label='Capacity' error={errors.capacity} hint='Blank means unlimited.'>
							<input type='number' min={1} {...bind('capacity')} className={input} />
						</Field>
						<div className='grid grid-cols-2 gap-3'>
							<Field label='Signups open' error={errors.registrationOpensAt}>
								<input type='datetime-local' {...bind('registrationOpensAt')} className={input} />
							</Field>
							<Field label='Signups close' error={errors.registrationClosesAt}>
								<input type='datetime-local' {...bind('registrationClosesAt')} className={input} />
							</Field>
						</div>
						<p className='text-xs text-gray-400 -mt-2'>
							Times are in your computer&apos;s time zone (Vancouver).
						</p>
						<Field label='Questions' error={errors.registrationQuestions}>
							<QuestionBuilder
								questions={form.registrationQuestions}
								onChange={(q) => set('registrationQuestions', q)}
								hasSignups={(post?.registeredCount ?? 0) > 0}
							/>
						</Field>
					</>
				)}
			</div>
			<footer className='px-5 py-4 border-t border-gray-100 shrink-0 flex items-center justify-end gap-3'>
				{error && <p className='text-red-500 text-sm mr-auto'>{error}</p>}
				{saved && <p className='text-green-600 text-sm'>Saved ✓</p>}
				<button
					type='button'
					onClick={onClose}
					disabled={saving}
					className='px-4 py-2 text-sm border border-gray-200 rounded-lg hover:bg-gray-50'
				>
					Close
				</button>
				<button
					type='button'
					onClick={handleSave}
					disabled={saving}
					className='px-4 py-2 text-sm text-white bg-primary rounded-lg hover:opacity-90 disabled:opacity-50'
				>
					{saving ? 'Saving...' : 'Save'}
				</button>
			</footer>
		</aside>
	);
}
