const KEY = 'gisau-return-to';

export function safeReturnPath(value) {
	const ok = typeof value === 'string' && value.startsWith('/') && !value.startsWith('//') && !value.includes('\\');
	return ok ? value : '/app';
}

export function rememberReturnPath(path) {
	sessionStorage.setItem(KEY, path);
}

export function takeReturnPath() {
	const value = sessionStorage.getItem(KEY);
	sessionStorage.removeItem(KEY);
	return safeReturnPath(value);
}
