export const ACADEMIC_YEARS = [
	'2022/2023',
	'2023/2024',
	'2024/2025',
	'2025/2026',
	'2026/2027',
];

const FRAME_VARIANTS = [
	{
		variant: 'portrait',
		label: 'Portrait 3:4',
		gridClass: 'col-span-1 row-span-2',
		aspectClass: 'aspect-[3/4]',
		width: 900,
		height: 1200,
	},
	{
		variant: 'landscape',
		label: 'Landscape 16:9',
		gridClass: 'col-span-2 row-span-1',
		aspectClass: 'aspect-[16/9]',
		width: 1600,
		height: 900,
	},
	{
		variant: 'square',
		label: 'Square 1:1',
		gridClass: 'col-span-1 row-span-1',
		aspectClass: 'aspect-square',
		width: 1080,
		height: 1080,
	},
	{
		variant: 'classic',
		label: 'Classic 4:3',
		gridClass: 'col-span-1 row-span-1',
		aspectClass: 'aspect-[4/3]',
		width: 1200,
		height: 900,
	},
	{
		variant: 'tall',
		label: 'Tall 2:3',
		gridClass: 'col-span-1 row-span-2',
		aspectClass: 'aspect-[2/3]',
		width: 800,
		height: 1200,
	},
	{
		variant: 'feature',
		label: 'Feature 4:3',
		gridClass: 'col-span-2 row-span-2',
		aspectClass: 'aspect-[4/3]',
		width: 1600,
		height: 1200,
	},
];

// Deterministic pattern so the 54 photos naturally mix portraits, squares, landscapes, and feature frames
const PATTERN_SEQUENCE = [0, 1, 2, 3, 4, 2, 5, 3, 0, 1, 3, 2, 4, 1, 2, 0, 3, 5];

function createPlaceholderPhotos(eventId, count = 54) {
	return Array.from({ length: count }, (_, index) => {
		const frame = FRAME_VARIANTS[PATTERN_SEQUENCE[index % PATTERN_SEQUENCE.length]];
		return {
			id: `${eventId}-photo-${index + 1}`,
			number: index + 1,
			src: null,
			alt: `Photo ${index + 1}`,
			...frame,
		};
	});
}

export const GALLERY_DATA = {
	'2026/2027': [
		{
			id: 'soto-26',
			title: 'SOTO 26',
			hasEvent: true,
			photos: createPlaceholderPhotos('soto-26', 54),
		},
		{
			id: 'liwetan-26',
			title: 'LIWETAN',
			hasEvent: true,
			photos: createPlaceholderPhotos('liwetan-26', 54),
		},
		{
			id: 'grow-with-gisau-26',
			title: 'GROW WITH GISAU',
			hasEvent: false,
			photos: [],
		},
	],
	'2025/2026': [
		{
			id: 'liwetan-25',
			title: 'LIWETAN',
			hasEvent: true,
			photos: createPlaceholderPhotos('liwetan-25', 54),
		},
		{
			id: 'grow-with-gisau-25',
			title: 'GROW WITH GISAU',
			hasEvent: true,
			photos: createPlaceholderPhotos('grow-with-gisau-25', 54),
		},
		{
			id: 'indomie-olympics-25',
			title: 'INDOMIE OLYMPICS',
			hasEvent: true,
			photos: createPlaceholderPhotos('indomie-olympics-25', 54),
		},
		{
			id: 'la-nusa-25',
			title: 'LA NUSA',
			hasEvent: true,
			photos: createPlaceholderPhotos('la-nusa-25', 54),
		},
	],
	'2024/2025': [],
	'2023/2024': [],
	'2022/2023': [],
};
