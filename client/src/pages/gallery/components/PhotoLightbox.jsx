import React, { useEffect, useRef, useState } from 'react';

export default function PhotoLightbox({
	event,
	year,
	photos,
	currentIndex,
	onChangeIndex,
	onClose,
}) {
	const [isZoomed, setIsZoomed] = useState(false);
	const [shareStatus, setShareStatus] = useState('');
	const [downloadStatus, setDownloadStatus] = useState('');
	const touchStartXRef = useRef(null);
	const thumbRefs = useRef([]);

	const total = photos?.length || 0;
	const photo = total > 0 && currentIndex >= 0 && currentIndex < total ? photos[currentIndex] : null;

	const goToPrev = () => {
		if (total <= 1) return;
		setIsZoomed(false);
		onChangeIndex((currentIndex - 1 + total) % total);
	};

	const goToNext = () => {
		if (total <= 1) return;
		setIsZoomed(false);
		onChangeIndex((currentIndex + 1) % total);
	};

	useEffect(() => {
		if (!photo) return undefined;

		const handleKeyDown = (e) => {
			if (e.key === 'Escape') {
				e.stopPropagation();
				onClose();
			} else if (e.key === 'ArrowLeft') {
				goToPrev();
			} else if (e.key === 'ArrowRight') {
				goToNext();
			}
		};

		window.addEventListener('keydown', handleKeyDown);
		return () => window.removeEventListener('keydown', handleKeyDown);
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [photo, currentIndex, total]);

	useEffect(() => {
		if (!photo) return undefined;
		const prevOverflow = document.body.style.overflow;
		document.body.style.overflow = 'hidden';
		return () => {
			document.body.style.overflow = prevOverflow;
		};
	}, [photo]);

	// Keep the active thumbnail centered in the bottom strip
	useEffect(() => {
		const activeThumb = thumbRefs.current[currentIndex];
		if (activeThumb) {
			activeThumb.scrollIntoView({
				behavior: 'smooth',
				inline: 'center',
				block: 'nearest',
			});
		}
	}, [currentIndex]);

	useEffect(() => {
		setIsZoomed(false);
	}, [currentIndex]);

	if (!photo) return null;

	const frameWidth = photo.width || 1200;
	const frameHeight = photo.height || 900;

	const handleTouchStart = (e) => {
		if (e.touches.length === 1) {
			touchStartXRef.current = e.touches[0].clientX;
		}
	};

	const handleTouchEnd = (e) => {
		if (touchStartXRef.current === null || e.changedTouches.length === 0) return;
		const deltaX = e.changedTouches[0].clientX - touchStartXRef.current;
		touchStartXRef.current = null;
		if (Math.abs(deltaX) > 45) {
			if (deltaX > 0) {
				goToPrev();
			} else {
				goToNext();
			}
		}
	};

	const handleDownload = async () => {
		if (downloadStatus === 'saving') return;
		setDownloadStatus('saving');
		const safeEventSlug = (event?.id || 'gisau-event').replace(/[^a-z0-9-_]/gi, '-');
		const filename = `${safeEventSlug}-photo-${String(photo.number).padStart(2, '0')}.png`;

		try {
			let blob;
			if (photo.src) {
				const response = await fetch(photo.src);
				blob = await response.blob();
			} else {
				const canvas = document.createElement('canvas');
				canvas.width = frameWidth;
				canvas.height = frameHeight;
				const ctx = canvas.getContext('2d');
				ctx.fillStyle = '#FFFFFF';
				ctx.fillRect(0, 0, frameWidth, frameHeight);
				blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
			}

			if (blob) {
				const url = URL.createObjectURL(blob);
				const link = document.createElement('a');
				link.href = url;
				link.download = filename;
				document.body.appendChild(link);
				link.click();
				link.remove();
				URL.revokeObjectURL(url);
				setDownloadStatus('done');
				setTimeout(() => setDownloadStatus(''), 2000);
			} else {
				setDownloadStatus('');
			}
		} catch {
			setDownloadStatus('');
		}
	};

	const handleShare = async () => {
		const params = new URLSearchParams();
		if (year) params.set('year', year);
		if (event?.id) params.set('event', event.id);
		params.set('photo', String(photo.number));
		const shareUrl = `${window.location.origin}/gallery?${params.toString()}`;

		try {
			if (navigator.share && /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent)) {
				await navigator.share({
					title: `${event?.title || 'GISAU Gallery'} — Photo ${photo.number}`,
					url: shareUrl,
				});
				return;
			}
			await navigator.clipboard.writeText(shareUrl);
			setShareStatus('Link copied!');
			setTimeout(() => setShareStatus(''), 2200);
		} catch {
			// Fallback copy when clipboard API isn't available
			try {
				await navigator.clipboard.writeText(shareUrl);
				setShareStatus('Link copied!');
				setTimeout(() => setShareStatus(''), 2200);
			} catch {
				setShareStatus('Copy URL from address bar');
				setTimeout(() => setShareStatus(''), 2500);
			}
		}
	};

	return (
		<div
			role='dialog'
			aria-modal='true'
			aria-label={`${event?.title || 'Gallery'} Photo ${photo.number} of ${total}`}
			className='fixed inset-0 z-50 bg-black/90 backdrop-blur-xs flex flex-col justify-between select-none'
			onClick={onClose}
		>
			{/* Top Toolbar */}
			<header
				className='flex items-center justify-between px-4 sm:px-6 py-3 sm:py-4 text-white bg-black/40 border-b border-white/10'
				onClick={(e) => e.stopPropagation()}
			>
				<div className='flex items-center gap-3 min-w-0'>
					<span className='font-oswald text-base sm:text-lg font-bold tracking-wider uppercase truncate'>
						{event?.title || 'Gallery'}
					</span>
					<span className='text-xs sm:text-sm font-montserrat text-white/75 bg-white/10 px-2.5 py-0.5 rounded-full whitespace-nowrap'>
						{currentIndex + 1} / {total}
					</span>
					{photo.label && (
						<span className='hidden md:inline-block text-xs font-montserrat text-white/60'>
							{photo.label}
						</span>
					)}
				</div>

				<div className='flex items-center gap-2 sm:gap-3'>
					{shareStatus && (
						<span className='text-xs font-montserrat bg-[#D8BABA] text-[#1E1E1E] font-semibold px-3 py-1 rounded-full'>
							{shareStatus}
						</span>
					)}

					{/* Zoom Toggle */}
					<button
						type='button'
						onClick={() => setIsZoomed((prev) => !prev)}
						title={isZoomed ? 'Zoom out' : 'Zoom in'}
						aria-label={isZoomed ? 'Zoom out' : 'Zoom in'}
						className='p-2 rounded-full bg-white/10 hover:bg-white/20 text-white transition-colors cursor-pointer'
					>
						<svg className='w-5 h-5' fill='none' stroke='currentColor' viewBox='0 0 24 24'>
							{isZoomed ? (
								<path
									strokeLinecap='round'
									strokeLinejoin='round'
									strokeWidth={1.8}
									d='M21 21l-4.35-4.35M17 11a6 6 0 11-12 0 6 6 0 0112 0zM8 11h6'
								></path>
							) : (
								<path
									strokeLinecap='round'
									strokeLinejoin='round'
									strokeWidth={1.8}
									d='M21 21l-4.35-4.35M17 11a6 6 0 11-12 0 6 6 0 0112 0zM11 8v6m-3-3h6'
								></path>
							)}
						</svg>
					</button>

					{/* Share Button */}
					<button
						type='button'
						onClick={handleShare}
						title='Share photo link'
						aria-label='Share photo link'
						className='flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/10 hover:bg-white/20 text-white text-xs sm:text-sm font-oswald tracking-wide uppercase transition-colors cursor-pointer'
					>
						<svg className='w-4 h-4' fill='none' stroke='currentColor' viewBox='0 0 24 24'>
							<path
								strokeLinecap='round'
								strokeLinejoin='round'
								strokeWidth={1.8}
								d='M8.684 13.342C8.886 12.938 9 12.482 9 12c0-.482-.114-.938-.316-1.342m0 2.684a3 3 0 110-2.684m0 2.684l6.632 3.316m-6.632-6l6.632-3.316m0 0a3 3 0 105.367-2.684 3 3 0 00-5.367 2.684zm0 9.316a3 3 0 105.368 2.684 3 3 0 00-5.368-2.684z'
							></path>
						</svg>
						<span className='hidden sm:inline'>Share</span>
					</button>

					{/* Download Button */}
					<button
						type='button'
						onClick={handleDownload}
						title='Download photo'
						aria-label='Download photo'
						className='flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#B55B56] hover:bg-[#9E4B47] text-white text-xs sm:text-sm font-oswald tracking-wide uppercase transition-colors cursor-pointer'
					>
						<svg className='w-4 h-4' fill='none' stroke='currentColor' viewBox='0 0 24 24'>
							<path
								strokeLinecap='round'
								strokeLinejoin='round'
								strokeWidth={1.8}
								d='M4 16v2a2 2 0 002 2h12a2 2 0 002-2v-2M7 10l5 5m0 0l5-5m-5 5V4'
							></path>
						</svg>
						<span className='hidden sm:inline'>
							{downloadStatus === 'done' ? 'Saved!' : 'Download'}
						</span>
					</button>

					{/* Close Button */}
					<button
						type='button'
						onClick={onClose}
						aria-label='Close lightbox'
						className='w-9 h-9 rounded-full bg-white/10 hover:bg-white/25 text-white text-lg font-bold flex items-center justify-center transition-colors cursor-pointer ml-1'
					>
						✕
					</button>
				</div>
			</header>

			{/* Main Photo Stage */}
			<div
				className='flex-1 relative flex items-center justify-center px-12 sm:px-20 py-4 overflow-auto'
				onTouchStart={handleTouchStart}
				onTouchEnd={handleTouchEnd}
			>
				{/* Previous Arrow */}
				<button
					type='button'
					onClick={(e) => {
						e.stopPropagation();
						goToPrev();
					}}
					aria-label='Previous photo'
					className='fixed left-2 sm:left-5 top-1/2 -translate-y-1/2 z-20 w-10 h-10 sm:w-12 sm:h-12 rounded-full bg-black/55 hover:bg-black/85 border border-white/20 text-white text-2xl flex items-center justify-center transition-colors cursor-pointer'
				>
					‹
				</button>

				{/* Enlarged Photo Frame */}
				<figure
					className='flex flex-col items-center justify-center max-w-full max-h-full m-0'
					onClick={(e) => {
						e.stopPropagation();
						setIsZoomed((prev) => !prev);
					}}
				>
					<div
						className={`transition-transform duration-300 ${
							isZoomed ? 'scale-125 sm:scale-150 cursor-zoom-out' : 'scale-100 cursor-zoom-in'
						}`}
					>
						{photo.src ? (
							<img
								src={photo.src}
								alt={photo.alt || `Photo ${photo.number}`}
								className='max-h-[58vh] sm:max-h-[64vh] max-w-full object-contain bg-white shadow-2xl border border-white/20'
							></img>
						) : (
							<svg
								width={frameWidth}
								height={frameHeight}
								viewBox={`0 0 ${frameWidth} ${frameHeight}`}
								className='max-h-[58vh] sm:max-h-[64vh] max-w-full w-auto h-auto bg-white shadow-2xl border border-[#ECE6D8]'
								role='img'
								aria-label={`Blank white picture ${photo.number} (${photo.label})`}
							>
								<rect width={frameWidth} height={frameHeight} fill='#FFFFFF'></rect>
							</svg>
						)}
					</div>
					<figcaption className='mt-3 text-xs sm:text-sm font-montserrat text-white/70 text-center'>
						Photo {photo.number} of {total}
						{photo.label ? ` · ${photo.label}` : ''}
					</figcaption>
				</figure>

				{/* Next Arrow */}
				<button
					type='button'
					onClick={(e) => {
						e.stopPropagation();
						goToNext();
					}}
					aria-label='Next photo'
					className='fixed right-2 sm:right-5 top-1/2 -translate-y-1/2 z-20 w-10 h-10 sm:w-12 sm:h-12 rounded-full bg-black/55 hover:bg-black/85 border border-white/20 text-white text-2xl flex items-center justify-center transition-colors cursor-pointer'
				>
					›
				</button>
			</div>

			{/* Scrollable Bottom Thumbnail Strip */}
			<footer
				className='bg-black/50 border-t border-white/10 px-4 py-3'
				onClick={(e) => e.stopPropagation()}
			>
				<div className='flex items-center gap-2 overflow-x-auto no-scrollbar py-1 max-w-5xl mx-auto'>
					{photos.map((thumb, idx) => {
						const isActive = idx === currentIndex;
						const isWide = (thumb.width || 1) > (thumb.height || 1);
						const isPortrait = (thumb.height || 1) > (thumb.width || 1);
						let sizeClass = 'w-11 h-11';
						if (isWide) sizeClass = 'w-14 h-10';
						if (isPortrait) sizeClass = 'w-9 h-12';

						return (
							<button
								key={thumb.id}
								ref={(el) => {
									thumbRefs.current[idx] = el;
								}}
								type='button'
								onClick={() => onChangeIndex(idx)}
								aria-label={`Jump to photo ${thumb.number}`}
								className={`flex-shrink-0 ${sizeClass} bg-white relative transition-all duration-200 cursor-pointer flex items-center justify-center ${
									isActive
										? 'ring-2 ring-[#D8BABA] scale-110 opacity-100'
										: 'opacity-55 hover:opacity-90'
								}`}
							>
								{thumb.src ? (
									<img
										src={thumb.src}
										alt={thumb.alt || `Thumbnail ${thumb.number}`}
										className='w-full h-full object-cover'
										loading='lazy'
									></img>
								) : (
									<span className='font-oswald text-[10px] font-semibold text-[#8C8476]'>
										{thumb.number}
									</span>
								)}
							</button>
						);
					})}
				</div>
			</footer>
		</div>
	);
}
