const MAX_CHARS = 3000; // LinkedIn's post character limit

function counterColor(count) {
  if (count > MAX_CHARS) return 'text-red-500';
  if (count > MAX_CHARS * 0.9) return 'text-red-500';
  if (count > MAX_CHARS * 0.7) return 'text-amber-500';
  return 'text-slate-400';
}

function borderColor(count) {
  if (count > MAX_CHARS) return 'border-red-300 focus:border-red-400 focus:ring-red-400';
  return 'border-slate-300 focus:border-linkedin focus:ring-linkedin';
}

export default function ComposeEditor({ value, onChange }) {
  const count = value.length;

  return (
    <div>
      <label className="mb-1 block text-sm font-medium text-slate-700">Post content</label>
      <textarea
        value={value}
        onChange={(e) => onChange(e.target.value)}
        rows={8}
        placeholder="What do you want to share on LinkedIn?"
        className={`w-full resize-y rounded-md border px-3 py-2 text-sm focus:outline-none focus:ring-1 ${borderColor(count)}`}
      />
      <div className={`mt-1 text-right text-xs font-medium ${counterColor(count)}`}>
        {count} / {MAX_CHARS}
      </div>
    </div>
  );
}
