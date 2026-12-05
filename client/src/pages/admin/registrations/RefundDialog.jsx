import Dialog from '@mui/material/Dialog';
import { adminUpdateRegistration } from 'libs/registrations';
import { useState } from 'react';
import { fullName } from './RegistrationRow';

// action: 'refunded' (note optional) or 'declined' (note required).
export default function RefundDialog({ token, row, action, onClose, onDone }) {
	const [note, setNote] = useState('');
	const [saving, setSaving] = useState(false);
	const [error, setError] = useState(null);
	const declining = action === 'declined';
	const trimmed = note.trim();

	const submit = async () => {
		if (saving || (declining && !trimmed)) return;
		setSaving(true);
		setError(null);
		try {
			await adminUpdateRegistration(token, row.id, { refund: { action, ...(trimmed && { note: trimmed }) } });
			onDone();
			onClose();
		} catch (e) {
			setError(e.message);
			setSaving(false);
		}
	};

	return (
		<Dialog open onClose={saving ? undefined : onClose} fullWidth maxWidth='xs'>
			<div className='p-5 space-y-3'>
				<h2 className='text-lg font-bold text-gray-900'>
					{declining ? 'Decline refund' : 'Mark refunded'}: {fullName(row)}
				</h2>
				<textarea
					rows={3}
					maxLength={500}
					value={note}
					onChange={(e) => setNote(e.target.value)}
					placeholder={declining ? 'Reason (required)' : 'Note, e.g. e-transfer ref CA1234 (optional)'}
					className='w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-primary'
				/>
				{error && <p className='text-red-600 text-sm'>{error}</p>}
				<div className='flex justify-end gap-2'>
					<button type='button' onClick={onClose} disabled={saving} className='px-4 py-2 text-sm border border-gray-200 rounded-lg'>
						Cancel
					</button>
					<button
						type='button'
						onClick={submit}
						disabled={saving || (declining && !trimmed)}
						className='px-4 py-2 text-sm text-white bg-primary rounded-lg disabled:opacity-50'
					>
						{declining ? 'Decline' : 'Mark refunded'}
					</button>
				</div>
			</div>
		</Dialog>
	);
}
