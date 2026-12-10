import { Button, Dialog, DialogActions, DialogContent, DialogTitle, Snackbar } from '@mui/material';
import { FINANCE_EMAIL, money, needsRefund, refundMailto } from 'libs/eventPricing';
import { cancel } from 'libs/registrations';
import { useEffect, useRef, useState } from 'react';

// `registration` is a snapshot of the signup to cancel (null = closed); keep this mounted so the toast survives.
export default function CancelSignupDialog({ registration, title, name, token, onClose, onCancelled }) {
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState(null);
	const [refunded, setRefunded] = useState(false);
	const [toast, setToast] = useState(false);

	// Keep the last values while the dialog animates closed.
	const last = useRef({});
	if (registration) last.current = { registration, title, name };
	const r = last.current.registration;
	({ title, name } = last.current);
	const amount = r ? money(Number(r.amountDue)) : '';
	const close = onClose;

	useEffect(() => {
		if (registration) {
			setError(null);
			setRefunded(false);
		}
	}, [registration]);

	const confirm = async () => {
		setBusy(true);
		setError(null);
		try {
			const res = await cancel(token, r.eventId);
			onCancelled();
			if (res.refundNeeded) {
				setRefunded(true);
			} else {
				setToast(true);
				close();
			}
		} catch (e) {
			setError(e.message);
		} finally {
			setBusy(false);
		}
	};

	let body = null;
	if (r && !refunded) {
		if (needsRefund(r)) {
			body = (
				<>
					You&apos;ve paid {amount}. <strong>Refunds aren&apos;t automatic: after cancelling, email {FINANCE_EMAIL} to get your refund.</strong>
				</>
			);
		} else if (Number(r.amountDue) > 0) {
			body = "You haven't paid, so there's nothing else to do.";
		}
	}

	return (
		<>
			<Dialog open={!!registration} onClose={busy ? undefined : close} fullWidth maxWidth='xs'>
				{refunded ? (
					<>
						<DialogTitle>Signup cancelled</DialogTitle>
						<DialogContent>
							Your spot is cancelled. To get your refund of {amount}, email {FINANCE_EMAIL}.
						</DialogContent>
						<DialogActions>
							<Button href={refundMailto(title, name)}>Email finance</Button>
							<Button onClick={close}>Close</Button>
						</DialogActions>
					</>
				) : (
					<>
						<DialogTitle>Cancel your signup for {title}?</DialogTitle>
						<DialogContent>
							{body}
							{error && <p className='text-red-500 text-sm mt-3'>{error}</p>}
						</DialogContent>
						<DialogActions>
							<Button onClick={close} disabled={busy}>
								Keep my spot
							</Button>
							<Button onClick={confirm} disabled={busy} color='error'>
								{busy ? 'Cancelling...' : 'Cancel signup'}
							</Button>
						</DialogActions>
					</>
				)}
			</Dialog>
			<Snackbar open={toast} autoHideDuration={4000} onClose={() => setToast(false)} message='Cancelled' />
		</>
	);
}
