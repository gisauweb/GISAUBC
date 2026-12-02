import React from 'react';

export default function PhotoCard({ photo, slotNumber, onClick, className = '' }) {
	const displayNumber = photo?.number ?? slotNumber;
	const hasImage = Boolean(photo?.src);

	return (
		<figure className={`bg-white border border-[#ECE6D8] shadow-2xs w-full h-full relative overflow-hidden group transition-all duration-200 hover:border-[#B55B56]/70 hover:shadow-md ${className}`}>
			<button
				type='button'
				onClick={onClick}
				aria-label={`Open photo ${displayNumber}${photo?.label ? ` (${photo.label})` : ''}`}
				className='w-full h-full block text-left cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-primary relative'
			>
				{hasImage ? (
					<img
						src={photo.src}
						alt={photo.alt || `Photo ${displayNumber}`}
						className='w-full h-full object-cover transition-transform duration-300 group-hover:scale-105'
						loading='lazy'
					></img>
				) : (
					<div className='w-full h-full bg-white'></div>
				)}

				{/* Subtle hover affordance */}
				<div className='absolute inset-0 bg-black/0 group-hover:bg-black/5 transition-colors duration-200 flex items-end justify-between p-2.5 pointer-events-none'>
					<span className='opacity-0 group-hover:opacity-100 transition-opacity duration-200 font-oswald text-xs font-semibold tracking-wide text-[#5A5348] bg-[#FAF7F0]/90 px-2 py-0.5 border border-[#ECE6D8]'>
						#{displayNumber}
					</span>
					<span
						aria-hidden='true'
						className='opacity-0 group-hover:opacity-100 transition-opacity duration-200 w-7 h-7 rounded-full bg-white/95 border border-[#ECE6D8] shadow-2xs flex items-center justify-center text-[#1E1E1E]'
					>
						<svg className='w-3.5 h-3.5' fill='none' stroke='currentColor' viewBox='0 0 24 24'>
							<path
								strokeLinecap='round'
								strokeLinejoin='round'
								strokeWidth={2}
								d='M15 3h6m0 0v6m0-6l-7 7M9 21H3m0 0v-6m0 6l7-7'
							></path>
						</svg>
					</span>
				</div>
			</button>
			<figcaption className='sr-only'>
				Photo {displayNumber} {photo?.label ? `— ${photo.label}` : ''}
			</figcaption>
		</figure>
	);
}
