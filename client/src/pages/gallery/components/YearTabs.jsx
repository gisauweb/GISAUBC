import React from 'react';

export default function YearTabs({ years, activeYear, onSelectYear }) {
	return (
		<nav aria-label='Academic year selection' className='w-full'>
			<div className='flex w-full items-center overflow-x-auto no-scrollbar'>
				{years.map((year) => {
					const isActive = year === activeYear;
					return (
						<button
							key={year}
							type='button'
							onClick={() => onSelectYear(year)}
							className={`flex-1 min-w-[100px] text-center font-oswald text-sm sm:text-base md:text-lg tracking-wide transition-colors duration-200 cursor-pointer whitespace-nowrap py-2 sm:py-2.5 px-3 rounded-t-md ${
								isActive
									? 'bg-[#D8BABA] text-[#1E1E1E] font-bold'
									: 'bg-[#FAF8EE] text-[#2D2D2D] font-semibold hover:bg-[#D8BABA]/60 hover:text-[#1E1E1E]'
							}`}
						>
							{year}
						</button>
					);
				})}
			</div>
		</nav>
	);
}