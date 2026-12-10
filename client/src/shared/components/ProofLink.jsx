import { openProof } from 'libs/paymentProof';

export default function ProofLink({ url, className = 'underline', children }) {
	return (
		<button
			type='button'
			className={className}
			onClick={(e) => {
				e.stopPropagation();
				openProof(url);
			}}
		>
			{children}
		</button>
	);
}
