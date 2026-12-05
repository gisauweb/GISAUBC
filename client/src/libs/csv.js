// Cells starting with = + - @ tab or CR get a leading ' so spreadsheets don't run them as formulas.
const cell = (v) => {
	let s = v === null || v === undefined ? '' : String(v);
	if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
	return `"${s.replace(/"/g, '""')}"`;
};

// columns: [{ header, value: (row) => any }]
export function toCsv(rows, columns) {
	const lines = [columns.map((c) => cell(c.header))];
	rows.forEach((r) => lines.push(columns.map((c) => cell(c.value(r)))));
	return lines.map((l) => l.join(',')).join('\r\n');
}

export const today = () => new Date().toLocaleDateString('en-CA');

export function slug(s) {
	return (
		String(s)
			.toLowerCase()
			.replace(/[^a-z0-9]+/g, '-')
			.replace(/^-+|-+$/g, '') || 'event'
	);
}

export function downloadCsv(filename, csv) {
	const url = URL.createObjectURL(new Blob(['\uFEFF', csv], { type: 'text/csv;charset=utf-8' }));
	const a = document.createElement('a');
	a.href = url;
	a.download = filename;
	a.click();
	setTimeout(() => URL.revokeObjectURL(url), 0);
}
