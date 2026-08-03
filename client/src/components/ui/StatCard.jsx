import Card from './Card';

const TONES = {
  slate: 'bg-slate-100 text-slate-600',
  blue: 'bg-blue-100 text-blue-700',
  amber: 'bg-amber-100 text-amber-700',
  emerald: 'bg-emerald-100 text-emerald-700',
  red: 'bg-red-100 text-red-600',
  linkedin: 'bg-linkedin-light text-linkedin',
};

export default function StatCard({ icon: Icon, label, value, tone = 'slate', onClick }) {
  const Component = onClick ? 'button' : 'div';

  return (
    <Card
      as={Component}
      onClick={onClick}
      padding="p-5"
      hover={!!onClick}
      className={onClick ? 'text-left' : ''}
    >
      <div className="flex items-center gap-3">
        {Icon && (
          <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${TONES[tone]}`}>
            <Icon className="h-5 w-5" aria-hidden="true" />
          </span>
        )}
        <div className="min-w-0">
          <p className="text-xs font-medium uppercase tracking-wide text-slate-400">{label}</p>
          <p className="mt-0.5 text-2xl font-semibold text-slate-900">{value}</p>
        </div>
      </div>
    </Card>
  );
}
