import { Controller } from 'react-hook-form';

export const inputClass = 'w-full p-3 rounded-lg bg-gray-100 border-none focus:ring-2 focus:ring-primary outline-none';
export const isEmpty = (v) => v === '' || (Array.isArray(v) && v.length === 0);

export default function QuestionField({ question: q, control, serverError }) {
	return (
		<Controller
			name={`q_${q.id}`}
			control={control}
			defaultValue={q.type === 'checkboxes' ? [] : ''}
			rules={{ validate: (v) => !q.required || !isEmpty(v) || 'Required' }}
			render={({ field, fieldState }) => {
				const error = fieldState.error?.message || serverError;
				return (
					<div>
						<label className='block text-sm font-medium text-gray-700 mb-1'>
							{q.label}
							{q.required && ' *'}
						</label>
						{q.type === 'short_text' && <input {...field} maxLength={200} className={inputClass} />}
						{q.type === 'long_text' && <textarea {...field} rows={4} maxLength={2000} className={inputClass} />}
						{q.type === 'select' && (
							<select {...field} className={inputClass}>
								<option value=''>Select...</option>
								{q.options.map((o) => (
									<option key={o} value={o}>
										{o}
									</option>
								))}
							</select>
						)}
						{q.type === 'checkboxes' &&
							q.options.map((o) => (
								<label key={o} className='flex items-center gap-3 py-1 cursor-pointer'>
									<input
										type='checkbox'
										className='accent-primary w-5 h-5'
										checked={field.value.includes(o)}
										onChange={(e) =>
											field.onChange(e.target.checked ? [...field.value, o] : field.value.filter((x) => x !== o))
										}
									/>
									<span className='text-gray-700'>{o}</span>
								</label>
							))}
						{q.type === 'yes_no' &&
							[true, false].map((v) => (
								<label key={String(v)} className='inline-flex items-center gap-2 mr-6 cursor-pointer'>
									<input
										type='radio'
										className='accent-primary w-5 h-5'
										checked={field.value === v}
										onChange={() => field.onChange(v)}
									/>
									<span className='text-gray-700'>{v ? 'Yes' : 'No'}</span>
								</label>
							))}
						{error && <span className='text-red-500 text-xs'>{error}</span>}
					</div>
				);
			}}
		/>
	);
}
