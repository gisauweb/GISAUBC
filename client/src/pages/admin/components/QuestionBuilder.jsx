const TYPES = [
	['short_text', 'Short text'],
	['long_text', 'Long text'],
	['select', 'Dropdown'],
	['checkboxes', 'Checkboxes'],
	['yes_no', 'Yes / No'],
];
const hasOptions = (type) => type === 'select' || type === 'checkboxes';
const input = 'border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-primary w-full';

// Ids are minted once (on save) and never change, so saved answers keep matching.
const makeId = (label) => {
	const slug =
		label
			.toLowerCase()
			.replace(/[^a-z0-9]+/g, '-')
			.replace(/^-|-$/g, '')
			.slice(0, 30) || 'q';
	return `${slug}-${Math.random().toString(36).slice(2, 6)}`;
};

export const withIds = (questions) =>
	questions.map((q) => (q.id || !q.label.trim() ? q : { ...q, id: makeId(q.label) }));

export default function QuestionBuilder({ questions, onChange, hasSignups }) {
	const update = (i, patch) => onChange(questions.map((q, j) => (j === i ? { ...q, ...patch } : q)));

	const setType = (i, type) => {
		const { options, ...q } = questions[i];
		const next = { ...q, type, ...(hasOptions(type) ? { options: options ?? [''] } : {}) };
		onChange(questions.map((x, j) => (j === i ? next : x)));
	};

	const move = (i, d) => {
		const next = [...questions];
		[next[i], next[i + d]] = [next[i + d], next[i]];
		onChange(next);
	};

	const remove = (i) => {
		if (
			hasSignups &&
			questions[i].id &&
			!window.confirm(
				'This event already has signups. Their answers keep the saved question label. Remove this question?',
			)
		) return;
		onChange(questions.filter((_, j) => j !== i));
	};

	return (
		<div className='space-y-3'>
			{questions.map((q, i) => (
				<div key={i} className='border border-gray-200 rounded-lg p-3 space-y-2'>
					<div className='flex gap-2'>
						<input
							type='text'
							placeholder='Question'
							value={q.label}
							onChange={(e) => update(i, { label: e.target.value })}
							className={input}
						/>
						<button
							type='button'
							onClick={() => move(i, -1)}
							disabled={i === 0}
							aria-label='Move up'
							className='px-2 text-gray-500 disabled:opacity-30'
						>
							↑
						</button>
						<button
							type='button'
							onClick={() => move(i, 1)}
							disabled={i === questions.length - 1}
							aria-label='Move down'
							className='px-2 text-gray-500 disabled:opacity-30'
						>
							↓
						</button>
						<button
							type='button'
							onClick={() => remove(i)}
							aria-label='Remove question'
							className='px-2 text-red-500'
						>
							&times;
						</button>
					</div>
					<div className='flex items-center gap-3'>
						<select
							value={q.type}
							onChange={(e) => setType(i, e.target.value)}
							className={`${input} bg-white`}
						>
							{TYPES.map(([value, label]) => (
								<option key={value} value={value}>
									{label}
								</option>
							))}
						</select>
						<label className='flex items-center gap-1.5 text-sm text-gray-600 whitespace-nowrap'>
							<input
								type='checkbox'
								checked={q.required}
								onChange={(e) => update(i, { required: e.target.checked })}
								className='accent-primary'
							/>
							Required
						</label>
					</div>
					{hasOptions(q.type) && (
						<textarea
							rows={3}
							placeholder='One option per line'
							value={(q.options ?? []).join('\n')}
							onChange={(e) => update(i, { options: e.target.value.split('\n') })}
							className={input}
						/>
					)}
				</div>
			))}
			<button
				type='button'
				onClick={() => onChange([...questions, { id: '', label: '', type: 'short_text', required: false }])}
				className='px-3 py-1.5 text-sm border border-gray-200 rounded-lg hover:bg-gray-50'
			>
				+ Add question
			</button>
		</div>
	);
}
