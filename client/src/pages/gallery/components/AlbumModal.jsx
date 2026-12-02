import React, { useEffect, useRef, useState } from 'react';
import PhotoCard from './PhotoCard';

export default function AlbumModal({ event, isOpen, onClose, onSelectPhoto, isLightboxOpen }) {
	const scrollContainerRef = useRef(null);
	const [showTopButton, setShowTopButton] = useState(false);

	useEffect(() => {
		if (!isOpen) return undefined;

		const handleKeyDown = (e) => {
			if (e.key === 'Escape' && !isLightboxOpen) {
				onClose();
			}
		};

		window.addEventListener('keydown', handleKeyDown);
		return () => window.removeEventListener('keydown', handleKeyDown);
	}, [isOpen, isLightboxOpen, onClose]);

	useEffect(() => {
		if (!isOpen) return undefined;
		const prevOverflow = document.body.style.overflow;
		document.body.style.overflow = 'hidden';
		return () => {
			document.body.style.overflow = prevOverflow;
		};
	}, [isOpen]);

	if (!isOpen || !event) return null;

	const photos = event.photos || [];

	const handleScroll = () => {
		if (!scrollContainerRef.current) return;
		setShowTopButton(scrollContainerRef.current.scrollTop > 260);
	};

	const scrollToTop = () => {
		scrollContainerRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
	};

	return (
		<div
			role='dialog'
			aria-modal='true'
			aria-label={`${event.title} Full Album`}
			className='fixed inset-0 z-40 flex items-center justify-center bg-black/65 backdrop-blur-xs p-3 sm:p-6'
			onClick={onClose}
		>
			<section
				className='w-full max-w-6xl max-h-[88vh] bg-[#F7F4DC] border border-[#DED7BE] shadow-2xl flex flex-col overflow-hidden relative'
				onClick={(e) => e.stopPropagation()}
			>
				{/* Sticky Album Header */}
				<header className='bg-[#D8BABA] px-5 sm:px-8 py-3.5 sm:py-4 flex items-center justify-between border-b border-[#C9A3A3] flex-shrink-0'>
					<div className='flex items-center gap-3 sm:gap-4'>
						<h2 className='font-oswald text-xl sm:text-2xl font-bold tracking-wider uppercase text-[#1E1E1E] m-0 underline underline-offset-4 decoration-2'>
							{event.title}
						</h2>
						<span className='bg-[#FFFDF5]/85 text-[#5A5348] font-oswald text-xs sm:text-sm font-semibold px-3 py-0.5 rounded-full'>
							{photos.length} Photos
						</span>
					</div>

					<button
						type='button'
						onClick={onClose}
						aria-label='Close album'
						className='w-9 h-9 rounded-full bg-white/80 hover:bg-white text-[#1E1E1E] font-bold text-lg flex items-center justify-center transition-colors cursor-pointer'
					>
						✕
					</button>
				</header>

				{/* Scrollable Multi-Size Photo Grid */}
				<div
					ref={scrollContainerRef}
					onScroll={handleScroll}
					className='flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8'
				>
					<div className='grid grid-flow-dense grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 auto-rows-[115px] sm:auto-rows-[135px] lg:auto-rows-[150px] gap-3 sm:gap-4'>
						{photos.map((photo, index) => (
							<div key={photo.id} className={photo.gridClass || 'col-span-1 row-span-1'}>
								<PhotoCard
									photo={photo}
									slotNumber={photo.number}
									onClick={() => onSelectPhoto(index)}
								/>
							</div>
						))}
					</div>
				</div>

				{/* Subtle Scroll Cue Footer */}
				<footer className='bg-[#EFEAD1] border-t border-[#DED7BE] px-5 sm:px-8 py-2.5 flex items-center justify-between text-xs sm:text-sm font-montserrat text-[#5A5348] flex-shrink-0'>
					<span>Click any picture to enlarge, share, or download</span>
					{showTopButton && (
						<button
							type='button'
							onClick={scrollToTop}
							className='font-oswald uppercase tracking-wide text-xs sm:text-sm font-semibold text-white bg-[#B55B56] hover:bg-[#9E4B47] px-3.5 py-1 rounded-full transition-colors cursor-pointer'
						>
							Back to Top ↑
						</button>
					)}
				</footer>
			</section>
		</div>
	);
}
