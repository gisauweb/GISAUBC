import supabase from 'libs/supabaseClient';

const MARKER = '/object/public/payment_proofs/';
const SIGNED_SECONDS = 300;

// The stored public URL only identifies the file; admins view it through a short-lived signed link.
async function signProofUrl(storedUrl) {
	try {
		const path = decodeURIComponent(storedUrl.split(MARKER)[1]);
		const { data, error } = await supabase.storage.from('payment_proofs').createSignedUrl(path, SIGNED_SECONDS);
		if (error) throw error;
		return data.signedUrl;
	} catch (e) {
		console.error('Could not sign payment proof link', e);
		return storedUrl;
	}
}

export async function openProof(storedUrl) {
	// Open during the click, or the browser blocks it as a pop-up.
	const tab = window.open('', '_blank');
	if (!tab) return window.alert('Allow pop-ups for this site to view the screenshot.');
	tab.opener = null;
	const url = await signProofUrl(storedUrl);
	// Members supply this URL, so never run a javascript: one.
	if (/^https?:\/\//i.test(url)) tab.location.replace(url);
	else tab.close();
}
