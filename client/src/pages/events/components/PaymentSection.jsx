import { FINANCE_EMAIL } from 'libs/eventPricing';

export function InteracInstructions({ amount }) {
	return (
		<div className='bg-games-box p-6 rounded-lg'>
			<h3 className='text-[#A04040] font-bold text-lg mb-4'>Interac e-Transfer Instructions</h3>
			<p className='text-sm text-gray-700 mb-2'>
				Send <strong>{amount}</strong> via INTERAC e-Transfer to the following email address:
			</p>
			<p className='font-bold mb-5'>📧 {FINANCE_EMAIL}</p>
			<p className='text-xs font-semibold uppercase tracking-wider text-gray-500 mb-2'>
				In the e-Transfer note/message, please include:
			</p>
			<ul className='text-sm text-gray-700 space-y-1 ml-4 list-disc'>
				<li>Your full name</li>
				<li>Your student number</li>
				<li>The event name</li>
			</ul>
		</div>
	);
}

export default function PaymentSection({ amount, method, methodProps, proofFile, onProofChange }) {
	return (
		<div className='flex flex-col gap-4'>
			<h3 className='font-bold text-lg text-gray-800'>Payment</h3>
			<div className='flex flex-col sm:flex-row gap-3 sm:gap-8'>
				{[
					['interac', 'Interac e-Transfer'],
					['cash', 'Cash at the door'],
				].map(([value, text]) => (
					<label key={value} className='flex items-center space-x-3 cursor-pointer'>
						<input type='radio' value={value} {...methodProps} className='accent-primary w-5 h-5' />
						<span className='text-gray-700 font-medium'>{text}</span>
					</label>
				))}
			</div>

			{method === 'interac' ? (
				<div>
					<InteracInstructions amount={amount} />
					<p className='text-sm text-gray-700 mt-4 mb-2'>
						Upload a screenshot of your transfer (required). Your spot is confirmed once finance verifies it.
					</p>
					<label className='flex flex-col items-center justify-center w-full border-2 border-dashed border-gray-300 rounded-lg p-6 cursor-pointer bg-white hover:bg-gray-50 transition-colors'>
						<input
							type='file'
							accept='image/*'
							className='hidden'
							onChange={(e) => onProofChange(e.target.files?.[0] ?? null)}
						/>
						{proofFile ? (
							<div className='text-center'>
								<p className='text-sm font-medium text-green-700'>✅ {proofFile.name}</p>
								<p className='text-xs text-gray-400 mt-1'>Click to replace</p>
							</div>
						) : (
							<div className='text-center'>
								<p className='text-sm text-gray-600 font-medium'>Click to upload your screenshot</p>
								<p className='text-xs text-gray-400 mt-1'>Image up to 5 MB</p>
							</div>
						)}
					</label>
				</div>
			) : (
				<p className='text-sm text-gray-700 bg-games-box p-4 rounded-lg'>
					Bring {amount} in cash. Your spot is held, but you&apos;ll pay at the door.
				</p>
			)}
		</div>
	);
}
