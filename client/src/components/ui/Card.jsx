export default function Card({
  children,
  hover = false,
  padding = 'p-6',
  className = '',
  as: Component = 'div',
  ...props
}) {
  return (
    <Component
      className={`rounded-2xl border border-slate-200 dark:border-neutral-800 bg-white dark:bg-neutral-950 shadow-soft ${padding} ${
        hover ? 'transition-shadow duration-200 hover:shadow-soft-lg' : ''
      } ${className}`}
      {...props}
    >
      {children}
    </Component>
  );
}
