import { usePost } from 'hooks/usePosts';
import { useQuote } from 'hooks/useRegistrations';
import { formatEventDate } from 'libs/datetime';
import { money, paymentLabel } from 'libs/eventPricing';
import { register as signUp, uploadEventProof } from 'libs/registrations';
import { rememberReturnPath } from 'libs/safeReturnPath';
import supabase from 'libs/supabaseClient';
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useLocation, useParams } from 'react-router-dom';
import useSWR from 'swr';
import CancelSignupDialog from 'shared/components/CancelSignupDialog';
import PaymentSection, { InteracInstructions } from './components/PaymentSection';
import QuestionField, { inputClass } from './components/QuestionField';

const readOnlyClass = `${inputClass} text-gray-500 cursor-not-allowed`;
const buttonClass =
	'bg-primary text-white px-10 py-2 rounded-full font-bold hover:bg-[#5a1e1e] transition-colors disabled:opacity-60 disabled:cursor-not-allowed';
const MEMBERS_ONLY_UNPAID_MESSAGE =
	"Your membership payment hasn't been confirmed yet, and this event is for members only. Once your membership payment is confirmed you can sign up here.";
const R9_MESSAGE =
	"Your membership payment hasn't been confirmed yet, so non-member pricing applies. If you chose cash, pay it at the door. If you sent an Interac e-Transfer, wait until we confirm it to get the member price.";

const fetchProfile = ([, token]) =>
	fetch(`${import.meta.env.VITE_API_BASE_URL}/auth/me`, { headers: { Authorization: `Bearer ${token}` } })
		.then((r) => r.json())
		.then((b) => b.profile ?? null);

function Notice({ children }) {
	return <p className='bg-games-box rounded-lg p-4 text-gray-700'>{children}</p>;
}

function SignupForm({ post, quote, session, profile, token, onDone }) {
	const meta = session.user.user_metadata ?? {};
	const [googleFirst = '', ...googleRest] = (meta.full_name ?? meta.name ?? '').split(' ');
	const isMember = quote.isMember && !!profile;
	const paid = quote.amountCents > 0;
	const amount = money(quote.amountCents / 100);

	const [proofFile, setProofFile] = useState(null);
	const [proofUrl, setProofUrl] = useState(null); // kept so a retry doesn't upload again
	const [error, setError] = useState(null);
	const [serverErrors, setServerErrors] = useState({});

	const {
		register,
		handleSubmit,
		watch,
		control,
		formState: { errors, isSubmitting },
	} = useForm({
		defaultValues: {
			firstName: isMember ? profile.firstName : googleFirst,
			lastName: isMember ? profile.lastName : googleRest.join(' '),
			studentId: '',
			paymentMethod: 'interac',
		},
	});
	const method = watch('paymentMethod');
	const needsProof = paid && method === 'interac';

	const onSubmit = async (v) => {
		setError(null);
		setServerErrors({});
		if (needsProof && !proofFile) {
			setError('Upload your payment screenshot to continue.');
			return;
		}
		const answers = Object.fromEntries(
			quote.questions.map((q) => [q.id, v[`q_${q.id}`]]).filter(([, a]) => a !== '' && a.length !== 0),
		);
		try {
			// The token captured at page load may have expired while the form was open.
			const { data } = await supabase.auth.getSession();
			const freshToken = data.session?.access_token ?? token;
			let paymentProofUrl = proofUrl;
			if (needsProof && !paymentProofUrl) {
				paymentProofUrl = await uploadEventProof(proofFile, session.user.id, post.id);
				setProofUrl(paymentProofUrl);
			}
			onDone(
				await signUp(freshToken, {
					eventId: post.id,
					firstName: v.firstName,
					lastName: v.lastName,
					studentId: v.studentId.trim() || null,
					paymentMethod: paid ? v.paymentMethod : null,
					...(needsProof && { paymentProofUrl }),
					answers,
				}),
			);
		} catch (e) {
			if (e.code === 'INVALID_ANSWERS') {
				setServerErrors(Object.fromEntries((e.details ?? []).map((d) => [d.questionId, d.message])));
			}
			if (e.code === 'INVALID_PROOF') {
				setProofUrl(null);
				setProofFile(null);
			}
			setError(e.message);
		}
	};

	const bothPrices = post.priceMember !== null && post.priceRegular !== null;
	const priceLine = !paid
		? 'Free'
		: `${bothPrices ? (quote.isMember ? 'Member price' : 'Non-member price') : 'Price'}: ${amount}`;

	return (
		<form onSubmit={handleSubmit(onSubmit)} className='flex flex-col gap-6'>
			<div className='grid grid-cols-1 md:grid-cols-2 gap-6'>
				{[
					['firstName', 'First Name'],
					['lastName', 'Last Name'],
				].map(([name, label]) => (
					<div key={name}>
						<label className='block text-sm font-medium text-gray-700 mb-1'>{label} *</label>
						<input
							{...register(name, { required: 'Required', validate: (x) => !!x.trim() || 'Required' })}
							readOnly={isMember}
							className={isMember ? readOnlyClass : inputClass}
						/>
						{errors[name] && <span className='text-red-500 text-xs'>{errors[name].message}</span>}
					</div>
				))}
				<div>
					<label className='block text-sm font-medium text-gray-700 mb-1'>Email</label>
					<input value={session.user.email} readOnly className={readOnlyClass} />
				</div>
				{!isMember && (
					<div>
						<label className='block text-sm font-medium text-gray-700 mb-1'>Student ID (optional)</label>
						<input
							{...register('studentId', { pattern: { value: /^(\d{8})?$/, message: 'Student ID must be 8 digits' } })}
							inputMode='numeric'
							className={inputClass}
						/>
						{errors.studentId && <span className='text-red-500 text-xs'>{errors.studentId.message}</span>}
					</div>
				)}
			</div>

			{quote.questions.map((q) => (
				<QuestionField key={q.id} question={q} control={control} serverError={serverErrors[q.id]} />
			))}

			<div>
				<p className='text-lg font-semibold'>{priceLine}</p>
				{quote.membershipUnpaid && <p className='text-sm text-amber-800 mt-1'>{R9_MESSAGE}</p>}
			</div>

			{paid && (
				<PaymentSection
					amount={amount}
					method={method}
					methodProps={register('paymentMethod')}
					proofFile={proofFile}
					onProofChange={(f) => {
						setProofFile(f);
						setProofUrl(null);
					}}
				/>
			)}

			{error && <p className='text-red-500 text-sm'>{error}</p>}
			<div>
				<button type='submit' disabled={isSubmitting} className={buttonClass}>
					{isSubmitting ? 'Signing up...' : 'Sign up'}
				</button>
			</div>
		</form>
	);
}

function Success({ registration: r }) {
	const free = Number(r.amountDue) === 0;
	return (
		<div className='flex flex-col gap-4'>
			<h2 className='text-2xl font-bold font-oswald text-primary'>You&apos;re signed up!</h2>
			<p className='text-gray-700'>{free ? 'This event is free.' : `Amount: ${money(Number(r.amountDue))}`}</p>
			{r.paymentMethod === 'interac' && <InteracInstructions amount={money(Number(r.amountDue))} />}
			{r.paymentMethod === 'cash' && (
				<Notice>Bring {money(Number(r.amountDue))} in cash. Your spot is held, but you&apos;ll pay at the door.</Notice>
			)}
			<p className='text-gray-700'>A confirmation email should arrive shortly.</p>
			<Link to='/app' className='text-primary font-semibold underline'>
				See it under My Events
			</Link>
		</div>
	);
}

export default function EventRegister() {
	const { id } = useParams();
	const location = useLocation();
	const { post, loading: postLoading, error: postError } = usePost(id);
	const [session, setSession] = useState(undefined); // undefined = still loading
	const [done, setDone] = useState(null);
	const [cancelTarget, setCancelTarget] = useState(null);

	useEffect(() => {
		supabase.auth.getSession().then(({ data }) => setSession(data.session));
	}, []);

	const token = session?.access_token;
	const { data: profile, error: profileError } = useSWR(token ? ['/auth/me', token] : null, fetchProfile);
	const { quote, error: quoteError, mutate } = useQuote(id, token);

	const signIn = () => {
		rememberReturnPath(location.pathname);
		supabase.auth.signInWithOAuth({
			provider: 'google',
			options: { redirectTo: `${window.location.origin}/auth/callback` },
		});
	};

	let body;
	if (postError) {
		body = <Notice>We couldn&apos;t find this event.</Notice>;
	} else if (postLoading || session === undefined) {
		body = <p className='text-gray-500'>Loading...</p>;
	} else if (!session) {
		body = (
			<button type='button' onClick={signIn} className={buttonClass}>
				Sign in with Google to sign up
			</button>
		);
	} else if (quoteError) {
		body = <p className='text-red-500'>{quoteError.message}</p>;
	} else if (!quote || (profile === undefined && !profileError)) {
		body = <p className='text-gray-500'>Loading...</p>;
	} else if (done) {
		body = <Success registration={done} />;
	} else if (quote.existingRegistration) {
		const reg = quote.existingRegistration;
		body = (
			<div className='flex flex-col gap-4'>
				<h2 className='text-2xl font-bold font-oswald text-primary'>You&apos;re signed up</h2>
				<p className='text-gray-700'>
					{paymentLabel(reg)}
					{Number(reg.amountDue) > 0 && ` (${money(Number(reg.amountDue))})`}
				</p>
				{new Date(post.date) > new Date() && (
					<div>
						<button type='button' onClick={() => setCancelTarget(reg)} className={buttonClass}>
							Cancel signup
						</button>
					</div>
				)}
			</div>
		);
	} else if (quote.windowState === 'not_internal') {
		body = <Notice>This event doesn&apos;t take signups on the website.</Notice>;
	} else if (quote.windowState === 'not_open_yet') {
		body = <Notice>Signups open {formatEventDate(post.registrationOpensAt)}.</Notice>;
	} else if (quote.windowState === 'closed') {
		body = <Notice>Signups are closed.</Notice>;
	} else if (quote.amountCents === null) {
		body = <Notice>{quote.membershipUnpaid ? MEMBERS_ONLY_UNPAID_MESSAGE : 'This event is for GISAU members only.'}</Notice>;
	} else if (quote.spotsLeft === 0) {
		body = <Notice>This event is full.</Notice>;
	} else {
		body = (
			<SignupForm post={post} quote={quote} session={session} profile={profile} token={token} onDone={(r) => {
						setDone(r);
						mutate();
					}}
				/>
		);
	}

	return (
		<div className='max-w-2xl mx-auto px-4 pt-32 pb-16 flex flex-col gap-8'>
			{post && (
				<div>
					<h1 className='text-3xl sm:text-4xl font-bold font-oswald'>{post.title}</h1>
					<p className='text-gray-600 mt-2'>
						{formatEventDate(post.date)} · {post.location}
					</p>
				</div>
			)}
			{body}
			<CancelSignupDialog
				registration={cancelTarget}
				title={post?.title}
				name={cancelTarget ? `${cancelTarget.firstName} ${cancelTarget.lastName}` : ''}
				token={token}
				onClose={() => setCancelTarget(null)}
				onCancelled={mutate}
			/>
		</div>
	);
}
