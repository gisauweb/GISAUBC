import React, { useEffect, useState } from 'react';
import { Box } from '@mui/material';
import { useSearchParams } from 'react-router-dom';
import galleryLandingImage from 'assets/landing-image/event.webp';
import { Footer, LandingImage, ScrollButton } from 'shared/components/index';
import PageHeading from 'shared/components/PageHeading';
import MainContainer from 'shared/layout/MainContainer';
import { ACADEMIC_YEARS, GALLERY_DATA } from './constants';
import YearTabs from './components/YearTabs';
import EventSection from './components/EventSection';
import AlbumModal from './components/AlbumModal';
import PhotoLightbox from './components/PhotoLightbox';

export default function Gallery() {
	const [searchParams, setSearchParams] = useSearchParams();

	const initialYearParam = searchParams.get('year');
	const startingYear = ACADEMIC_YEARS.includes(initialYearParam) ? initialYearParam : '2026/2027';

	const [activeYear, setActiveYear] = useState(startingYear);

	const currentEvents = GALLERY_DATA[activeYear] || [];

	const initialEventParam = searchParams.get('event');
	const matchedInitialEvent = currentEvents.find((ev) => ev.id === initialEventParam);

	const [expandedEventId, setExpandedEventId] = useState(
		matchedInitialEvent?.id || currentEvents[0]?.id || null
	);
	const [albumEventId, setAlbumEventId] = useState(null);
	const [lightboxState, setLightboxState] = useState(() => {
		const photoParam = Number(searchParams.get('photo'));
		if (
			matchedInitialEvent &&
			matchedInitialEvent.hasEvent &&
			Number.isInteger(photoParam) &&
			photoParam >= 1 &&
			photoParam <= (matchedInitialEvent.photos?.length || 0)
		) {
			return { eventId: matchedInitialEvent.id, index: photoParam - 1 };
		}
		return null;
	});

	// Sync shared deep links if URL query params change via back/forward navigation
	useEffect(() => {
		const photoParam = searchParams.get('photo');
		const eventParam = searchParams.get('event');
		const yearParam = searchParams.get('year');

		if (yearParam && ACADEMIC_YEARS.includes(yearParam) && yearParam !== activeYear) {
			setActiveYear(yearParam);
		}
		if (!photoParam && (lightboxState || !eventParam)) {
			setLightboxState(null);
		} else if (photoParam && eventParam) {
			const yearEvents = GALLERY_DATA[yearParam || activeYear] || [];
			const targetEvent = yearEvents.find((ev) => ev.id === eventParam);
			const idx = Number(photoParam) - 1;
			if (targetEvent?.hasEvent && idx >= 0 && idx < (targetEvent.photos?.length || 0)) {
				setExpandedEventId(targetEvent.id);
				setLightboxState({ eventId: targetEvent.id, index: idx });
			}
		}
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [searchParams]);

	const handleSelectYear = (year) => {
		setActiveYear(year);
		setAlbumEventId(null);
		setLightboxState(null);
		const newEvents = GALLERY_DATA[year] || [];
		setExpandedEventId(newEvents[0]?.id || null);
		setSearchParams({}, { replace: true });
	};

	const handleToggleEvent = (eventId) => {
		setExpandedEventId((prev) => (prev === eventId ? null : eventId));
	};

	const openLightbox = (eventId, index) => {
		setLightboxState({ eventId, index });
		setSearchParams(
			{
				year: activeYear,
				event: eventId,
				photo: String(index + 1),
			},
			{ replace: false }
		);
	};

	const changeLightboxIndex = (newIndex) => {
		if (!lightboxState) return;
		setLightboxState({ ...lightboxState, index: newIndex });
		setSearchParams(
			{
				year: activeYear,
				event: lightboxState.eventId,
				photo: String(newIndex + 1),
			},
			{ replace: true }
		);
	};

	const closeLightbox = () => {
		setLightboxState(null);
		setSearchParams({}, { replace: true });
	};

	const albumEvent = currentEvents.find((ev) => ev.id === albumEventId) || null;
	const lightboxEvent = lightboxState
		? currentEvents.find((ev) => ev.id === lightboxState.eventId) || null
		: null;

	return (
		<Box className='bg-[#FFFDF5]'>
			<LandingImage bgImage={galleryLandingImage} text='Gallery' />
			<MainContainer>
				<PageHeading>
					Relive our memorable moments and celebrations with the GISAU community.
				</PageHeading>

				{/* Year Tabs Selection */}
				<section aria-label='Academic Year Selection' className='mb-3 sm:mb-4'>
					<YearTabs
						years={ACADEMIC_YEARS}
						activeYear={activeYear}
						onSelectYear={handleSelectYear}
					/>
				</section>

				{/* Event Sections List / Accordion */}
				<section aria-label='Gallery Event Sections' className='w-full pb-20'>
					{currentEvents.length > 0 ? (
						<div className='flex flex-col'>
							{currentEvents.map((event) => (
								<EventSection
									key={event.id}
									event={event}
									isExpanded={expandedEventId === event.id}
									onToggle={() => handleToggleEvent(event.id)}
									onOpenAlbum={() => setAlbumEventId(event.id)}
									onSelectPhoto={(index) => openLightbox(event.id, index)}
								/>
							))}
						</div>
					) : (
						<div className='py-16 text-center w-full'>
							<p className='font-oswald text-2xl sm:text-3xl md:text-4xl font-bold text-translucent tracking-wide'>
								Stay tuned :)
							</p>
						</div>
					)}
				</section>

				<ScrollButton threshold={1 / 2} />
			</MainContainer>

			{/* Scrollable 54-Photo Full Album Modal */}
			<AlbumModal
				event={albumEvent}
				isOpen={Boolean(albumEvent)}
				onClose={() => setAlbumEventId(null)}
				onSelectPhoto={(index) => openLightbox(albumEvent.id, index)}
				isLightboxOpen={Boolean(lightboxState)}
			/>

			{/* Interactive Photo Lightbox (Enlarge, Next/Back, Zoom, Share, Download) */}
			<PhotoLightbox
				event={lightboxEvent}
				year={activeYear}
				photos={lightboxEvent?.photos || []}
				currentIndex={lightboxState?.index ?? 0}
				onChangeIndex={changeLightboxIndex}
				onClose={closeLightbox}
			/>

			<Footer />
		</Box>
	);
}
