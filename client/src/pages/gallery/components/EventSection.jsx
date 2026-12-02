import React from 'react';
import PhotoCard from './PhotoCard';

export default function EventSection({
	event,
	isExpanded,
	onToggle,
	onOpenAlbum,
	onSelectPhoto,
}) {
	const hasEvent = Boolean(event.hasEvent);
	const photos = event.photos || [];

	return (
		<article className='w-full overflow-hidden transition-all duration-300 border-b border-white'>
			{/* Event Header Banner */}
			<header>
				<button
					type='button'
					onClick={onToggle}
					aria-expanded={isExpanded}
					className={`w-full py-2.5 sm:py-3 px-4 sm:px-6 flex items-center justify-between text-left cursor-pointer transition-colors duration-200 ${
						isExpanded
							? 'bg-[#D8BABA] text-[#1E1E1E]'
							: 'bg-[#F3F3F3] hover:bg-[#EAEAEA] text-[#1E1E1E]'
					}`}
				>
					<h2
						className={`font-oswald text-base sm:text-lg font-bold tracking-wider uppercase m-0 ${
							isExpanded ? 'underline underline-offset-4 decoration-2' : ''
						}`}
					>
						{event.title}
					</h2>

					<span
						className={`transform transition-transform duration-300 text-base sm:text-lg leading-none font-bold ${
							isExpanded ? 'rotate-180' : 'rotate-0'
						}`}
						aria-hidden='true'
					>
						▾
					</span>
				</button>
			</header>

			{/* Expanded Container */}
			{isExpanded && (
				<section
					aria-label={`${event.title} Gallery Content`}
					className='bg-[#F7F4DC] p-5 sm:p-7 md:p-9 lg:p-10 transition-all duration-300'
				>
					{hasEvent ? (
						<div className='flex flex-col lg:flex-row gap-4 sm:gap-5 items-stretch'>
							{/* Left Column: 2x2 photo grid + "Click here for more!" button */}
							<div className='w-full lg:w-[50%] flex flex-col gap-4 sm:gap-5'>
								{/* Row 1: Narrow Portrait + Wide Landscape */}
								<div className='flex gap-4 sm:gap-5 h-44 sm:h-52'>
									<div className='w-[30%] flex-shrink-0'>
										<PhotoCard
											photo={photos[0]}
											slotNumber={1}
											onClick={() => onSelectPhoto(0)}
										/>
									</div>
									<div className='flex-1 min-w-0'>
										<PhotoCard
											photo={photos[1]}
											slotNumber={2}
											onClick={() => onSelectPhoto(1)}
										/>
									</div>
								</div>

								{/* Row 2: Two Medium Boxes */}
								<div className='flex gap-4 sm:gap-5 h-44 sm:h-52'>
									<div className='flex-1 min-w-0'>
										<PhotoCard
											photo={photos[2]}
											slotNumber={3}
											onClick={() => onSelectPhoto(2)}
										/>
									</div>
									<div className='flex-1 min-w-0'>
										<PhotoCard
											photo={photos[3]}
											slotNumber={4}
											onClick={() => onSelectPhoto(3)}
										/>
									</div>
								</div>

								{/* "Click here for more!" Pill Button */}
								<div className='pt-1 flex items-center gap-3'>
									<button
										type='button'
										onClick={onOpenAlbum}
										className='bg-[#B55B56] hover:bg-[#9E4B47] text-white font-oswald text-xs sm:text-sm font-semibold px-5 py-2 rounded-full transition-colors cursor-pointer shadow-2xs'
									>
										Click here for more!
									</button>
									{photos.length > 0 && (
										<span className='font-montserrat text-xs text-[#6B6256]'>
											{photos.length} photos
										</span>
									)}
								</div>
							</div>

							{/* Middle Column: Tall Vertical Photo */}
							<div className='w-full lg:w-[20%] h-64 sm:h-80 lg:h-[calc(26rem+1.25rem)] flex-shrink-0'>
								<PhotoCard
									photo={photos[4]}
									slotNumber={5}
									onClick={() => onSelectPhoto(4)}
								/>
							</div>

							{/* Right Column: Event Description Box */}
							<aside className='w-full lg:w-[30%] min-h-64 lg:min-h-full bg-white border border-[#ECE6D8] shadow-2xs flex items-center justify-center p-6 text-center'>
								<p className='font-montserrat text-base sm:text-lg leading-relaxed text-[#1E1E1E] m-0 max-w-md'>
									{event.description || 'event description.'}
								</p>
							</aside>
						</div>
					) : (
						/* Stay Tuned for events without past events */
						<div className='py-12 sm:py-16 text-center w-full'>
							<p className='font-oswald text-2xl sm:text-3xl md:text-4xl font-bold text-translucent tracking-wide'>
								Stay tuned :)
							</p>
						</div>
					)}
				</section>
			)}
		</article>
	);
}
