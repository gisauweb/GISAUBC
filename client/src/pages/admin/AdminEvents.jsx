import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { formatEventDate } from 'libs/datetime';
import EventForm from './components/EventForm';

const postsUrl = `${import.meta.env.VITE_API_BASE_URL}/posts`;

async function postsRequest(token, path, { method = 'GET', body } = {}) {
	const res = await fetch(`${postsUrl}${path}`, {
		method,
		headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
		body: body === undefined ? undefined : JSON.stringify(body),
	});
	const data = await res.json().catch(() => ({}));
	if (!res.ok) {
		const err = new Error(data.error ?? 'Request failed');
		err.details = data.details;
		throw err;
	}
	return data;
}

const MODE_LABELS = { none: 'No signup', external: 'Google Form', internal: 'Website' };

export default function AdminEvents({ token }) {
	const [posts, setPosts] = useState([]);
	const [loading, setLoading] = useState(true);
	const [error, setError] = useState(null);
	const [selected, setSelected] = useState(null); // post, 'new', or null
	const [formKey, setFormKey] = useState(0); // only changes on open, so creating keeps the form (and its Saved note)

	const load = async () => {
		try {
			setPosts(await postsRequest(token, '/admin/all'));
			setError(null);
		} catch (e) {
			setError(e.message);
		} finally {
			setLoading(false);
		}
	};
	useEffect(() => {
		load();
	}, []);

	const creating = selected === 'new';
	const save = (payload) =>
		creating
			? postsRequest(token, '', { method: 'POST', body: payload })
			: postsRequest(token, `/${selected.id}`, { method: 'PATCH', body: payload });

	const open = (next) => {
		setSelected(next);
		setFormKey((k) => k + 1);
	};

	const handleSaved = (saved) => {
		setSelected((prev) => ({ registeredCount: 0, ...(prev === 'new' ? {} : prev), ...saved }));
		load();
	};

	return (
		<main className='flex h-full overflow-hidden'>
			<section className='flex flex-col flex-1 min-w-0 overflow-hidden p-6'>
				<header className='flex items-center justify-between gap-4 mb-4 shrink-0'>
					<div>
						<h1 className='text-xl font-bold text-gray-900'>Events &amp; Rantangan</h1>
						<p className='text-gray-500 text-sm mt-0.5'>
							{posts.length}
{' '}
post
							{posts.length !== 1 ? 's' : ''}
						</p>
					</div>
					<button
						type='button'
						onClick={() => open('new')}
						className='px-4 py-2 text-sm text-white bg-primary rounded-lg hover:opacity-90'
					>
						New event
					</button>
				</header>
				{loading && <p className='text-gray-500 text-sm'>Loading events...</p>}
				{error && <p className='text-red-500 text-sm'>{error}</p>}
				{!loading && !error && (
					<div className='overflow-auto rounded-xl border border-gray-200 flex-1 bg-white'>
						<table className='w-full text-sm'>
							<thead className='bg-gray-50 text-gray-500 text-xs uppercase tracking-wide sticky top-0'>
								<tr>
									<th className='px-4 py-3 text-left'>Title</th>
									<th className='px-4 py-3 text-left'>Date</th>
									<th className='px-4 py-3 text-left'>Type</th>
									<th className='px-4 py-3 text-left'>Status</th>
									<th className='px-4 py-3 text-left'>Mode</th>
									<th className='px-4 py-3 text-left'>Capacity</th>
									<th className='px-4 py-3 text-left'>Signups</th>
								</tr>
							</thead>
							<tbody className='divide-y divide-gray-100'>
								{posts.length === 0 && (
									<tr>
										<td colSpan={7} className='px-4 py-8 text-center text-gray-400'>
											No events yet
										</td>
									</tr>
								)}
								{posts.map((p) => (
									<tr
										key={p.id}
										onClick={() => open(p)}
										className={`cursor-pointer transition-colors ${
											selected?.id === p.id
												? 'bg-primary/5 border-l-2 border-primary'
												: 'hover:bg-gray-50'
										}`}
									>
										<td className='px-4 py-3 font-medium text-gray-900'>{p.title}</td>
										<td className='px-4 py-3 text-gray-500 whitespace-nowrap'>
											{formatEventDate(p.date)}
										</td>
										<td className='px-4 py-3 text-gray-500 capitalize'>{p.type}</td>
										<td className='px-4 py-3'>
											<span
												className={`text-xs font-medium px-2 py-0.5 rounded-full ${
													p.status === 'published'
														? 'bg-green-100 text-green-700'
														: 'bg-gray-100 text-gray-600'
												}`}
											>
												{p.status}
											</span>
										</td>
										<td className='px-4 py-3 text-gray-500'>{MODE_LABELS[p.registrationMode]}</td>
										<td className='px-4 py-3 text-gray-500'>
											{p.registrationMode === 'internal' ? p.capacity ?? 'Unlimited' : '—'}
										</td>
										<td className='px-4 py-3 text-gray-500 whitespace-nowrap'>
											{p.registrationMode === 'internal' ? (
												<>
													{p.registeredCount ?? 0}{' '}
													<Link
														to={`/admin/registrations?event=${p.id}`}
														onClick={(e) => e.stopPropagation()}
														className='text-primary hover:underline ml-1'
													>
														View signups →
													</Link>
												</>
											) : (
												'—'
											)}
										</td>
									</tr>
								))}
							</tbody>
						</table>
					</div>
				)}
			</section>
			{selected && (
				<div className='w-[30rem] shrink-0 overflow-hidden flex flex-col'>
					<EventForm
						key={formKey}
						post={creating ? null : selected}
						save={save}
						onClose={() => setSelected(null)}
						onSaved={handleSaved}
					/>
				</div>
			)}
		</main>
	);
}
