import BlockOutlinedIcon from '@mui/icons-material/BlockOutlined';
import ConstructionOutlinedIcon from '@mui/icons-material/ConstructionOutlined';
import supabase from 'libs/supabaseClient';
import { useEffect, useRef, useState } from 'react';
import { Route, Routes } from 'react-router-dom';
import AdminDashboard from './AdminDashboard';
import AdminEvents from './AdminEvents';
import AdminLayout from './AdminLayout';
import AdminMembers from './AdminMembers';
import AdminRegistrations from './AdminRegistrations';
import AdminSignIn from './AdminSignIn';
import AdminCashPayments from './AdminCashPayments';

function ComingSoon({ page }) {
	return (
		<div className='p-8 flex flex-col items-center justify-center h-full text-center'>
			<ConstructionOutlinedIcon sx={{ fontSize: 48 }} className='text-gray-400 mb-4' />
			<h2 className='text-xl font-bold text-gray-800 mb-2'>{page}</h2>
			<p className='text-gray-500 text-sm'>This section is coming soon.</p>
		</div>
	);
}

export default function AdminApp() {
	const [email, setEmail] = useState(null);
	const [profile, setProfile] = useState(null);
	const [loading, setLoading] = useState(true);
	const [isAdmin, setIsAdmin] = useState(false);
	const [token, setToken] = useState(null);

	const isRefreshing = useRef(false);
	const profileLoaded = useRef(false);
	const userId = useRef(null);

	const refreshAccountState = async () => {
		if (isRefreshing.current) return;
		isRefreshing.current = true;
		setLoading(true);

		try {
			const { data } = await supabase.auth.getSession();
			const session = data.session;
			userId.current = session?.user.id ?? null;

			if (!session) {
				setEmail(null);
				setProfile(null);
				setIsAdmin(false);
				setToken(null);
				return;
			}

			setEmail(session.user.email);
			setToken(session.access_token);

			const res = await fetch(`${import.meta.env.VITE_API_BASE_URL}/auth/me`, {
				headers: { Authorization: `Bearer ${session.access_token}` },
			});
			const body = await res.json();
			const p = body.profile ?? null;
			setProfile(p);
			setIsAdmin(p?.role === 'admin');
			profileLoaded.current = true;
		} catch {
			setEmail(null);
			setProfile(null);
			setIsAdmin(false);
			setToken(null);
			profileLoaded.current = false;
		} finally {
			setLoading(false);
			isRefreshing.current = false;
		}
	};

	useEffect(() => {
		refreshAccountState();

		const { data: sub } = supabase.auth.onAuthStateChange((event, session) => {
			if (event === 'SIGNED_IN' && !profileLoaded.current) {
				refreshAccountState();
			} else if (session && (event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED')) {
				if (session.user.id === userId.current) setToken(session.access_token);
				else setTimeout(refreshAccountState); // a different user: recheck admin access, outside the auth callback
			}
		});

		return () => sub.subscription.unsubscribe();
	}, []);

	const logout = async () => {
		await supabase.auth.signOut();
		setEmail(null);
		setProfile(null);
		setIsAdmin(false);
		setToken(null);
		profileLoaded.current = false;
	};

	// ── Loading ──────────────────────────────────────────────────────────────
	if (loading) {
		return (
			<div className='h-screen flex items-center justify-center bg-gray-100'>
				<div className='text-center'>
					<div className='animate-spin rounded-full h-10 w-10 border-b-2 border-primary mx-auto mb-3' />
					<p className='text-gray-500 text-sm'>Checking access...</p>
				</div>
			</div>
		);
	}

	// ── Not signed in ────────────────────────────────────────────────────────
	if (!email) return <AdminSignIn login={async () => {
		await supabase.auth.signInWithOAuth({
			provider: 'google',
			options: { redirectTo: `${window.location.origin}/auth/admin-callback` },
		});
	}} />;

	// ── Signed in but not admin ──────────────────────────────────────────────
	if (!isAdmin) {
		return (
			<div className='h-screen flex items-center justify-center bg-gray-100'>
				<div className='bg-white p-10 rounded-xl shadow-md text-center max-w-sm mx-4 border border-gray-200'>
					<BlockOutlinedIcon sx={{ fontSize: 40 }} className='text-red-500 mb-4' />
					<h2 className='text-xl font-bold text-gray-800 mb-2'>Access Denied</h2>
					<p className='text-gray-500 text-sm mb-6'>
						<span className='font-medium'>{email}</span> does not have admin privileges.
					</p>
					<button onClick={logout} className='text-sm text-red-500 hover:text-red-700 font-medium'>
						Sign out
					</button>
				</div>
			</div>
		);
	}

	// ── Admin ────────────────────────────────────────────────────────────────
	return (
		<AdminLayout profile={profile} onLogout={logout}>
			<Routes>
				<Route index element={<AdminDashboard profile={profile} />} />
				<Route path='members' element={<AdminMembers token={token} />} />
				<Route path='cash' element={<AdminCashPayments token={token} />} />
				<Route path='events' element={<AdminEvents token={token} />} />
				<Route path='registrations' element={<AdminRegistrations token={token} />} />
				<Route path='existing' element={<ComingSoon page='Existing Members' />} />
				<Route path='merch' element={<ComingSoon page='Merch' />} />
			</Routes>
		</AdminLayout>
	);
}
