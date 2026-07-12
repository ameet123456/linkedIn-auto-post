import { formatDistanceToNowStrict, isToday, isTomorrow, isYesterday, format } from 'date-fns';

/**
 * "2 minutes ago", "in 18 minutes" — for timestamps that already happened
 * or are imminently upcoming (published_at, updated_at, near-term schedules).
 */
export function timeAgo(dateStr) {
  if (!dateStr) return '';
  const date = new Date(dateStr);
  const suffix = date.getTime() > Date.now() ? '' : ' ago';
  const prefix = date.getTime() > Date.now() ? 'in ' : '';
  return `${prefix}${formatDistanceToNowStrict(date)}${suffix}`;
}

/**
 * "Today 9:00 AM", "Tomorrow 9:00 AM", or "Jul 4, 2026 9:00 AM" — for
 * scheduled dates further in the future, where an exact time is more useful
 * than a relative one.
 */
export function friendlyDateTime(dateStr) {
  if (!dateStr) return '';
  const date = new Date(dateStr);
  const time = format(date, 'h:mm a');

  if (isToday(date)) return `Today ${time}`;
  if (isTomorrow(date)) return `Tomorrow ${time}`;
  if (isYesterday(date)) return `Yesterday ${time}`;
  return `${format(date, 'MMM d, yyyy')} ${time}`;
}

/**
 * Chooses relative ("in 18 minutes") for anything within the next 24 hours,
 * and a friendly absolute date/time ("Tomorrow 9:00 AM") beyond that —
 * matching the spec's "Publishes in 18 minutes" / "Tomorrow 9:00 AM" mix.
 */
export function scheduleLabel(dateStr) {
  if (!dateStr) return '';
  const date = new Date(dateStr);
  const diffMs = date.getTime() - Date.now();
  const oneDayMs = 24 * 60 * 60 * 1000;

  if (diffMs > 0 && diffMs < oneDayMs) {
    return `Publishes ${timeAgo(dateStr)}`;
  }
  return friendlyDateTime(dateStr);
}
