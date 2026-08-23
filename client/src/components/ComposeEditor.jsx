const MAX_CHARS = 3000; // LinkedIn's post character limit

function counterColor(count) {
  if (count > MAX_CHARS) return 'text-red-500 dark:text-red-400';
  if (count > MAX_CHARS * 0.9) return 'text-red-500 dark:text-red-400';
  if (count > MAX_CHARS * 0.7) return 'text-amber-500';
  return 'text-slate-400 dark:text-neutral-600';
}

function borderColor(count) {
  if (count > MAX_CHARS) return 'border-red-300 dark:border-red-900/60 focus:border-red-400 focus:ring-red-400';
  return 'border-slate-300 dark:border-neutral-700 focus:border-linkedin focus:dark:border-neutral-700 focus:ring-linkedin focus:dark:ring-neutral-600';
}

export default function ComposeEditor({ value, onChange }) {
  const count = value.length;

  return (
    <div>
      <div className="mb-1.5 flex items-center justify-between">
        <label htmlFor="compose-content" className="block text-sm font-medium text-slate-700 dark:text-neutral-300">
          Post content
        </label>
        <span className={`text-xs font-medium tabular-nums ${counterColor(count)}`}>
          {count} / {MAX_CHARS}
        </span>
      </div>
      <textarea
        id="compose-content"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        rows={10}
        placeholder="What do you want to share on LinkedIn?"
        className={`w-full resize-y rounded-xl border bg-white dark:bg-neutral-950 px-3.5 py-3 text-sm leading-relaxed text-slate-900 dark:text-neutral-100 placeholder:text-slate-400 dark:placeholder:text-neutral-600 focus:outline-none focus:ring-1 ${borderColor(count)}`}
      />
    </div>
  );
}
