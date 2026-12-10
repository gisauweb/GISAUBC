const pad = (n) => String(n).padStart(2, '0');

export function localInputToIso(value) {
	return value ? new Date(value).toISOString() : null;
}

export function isoToLocalInput(iso) {
	if (!iso) return '';
	const d = new Date(iso);
	const date = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
	return `${date}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function formatEventDate(iso) {
	return new Date(iso).toLocaleString('en-CA', {
		timeZone: 'America/Vancouver',
		dateStyle: 'medium',
		timeStyle: 'short',
	});
}
