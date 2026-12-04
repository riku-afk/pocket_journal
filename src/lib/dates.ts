const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MONTHS_LONG = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const DAYS_LONG = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

const pad = (n: number) => String(n).padStart(2, '0');

export const parseDate = (iso: string) => {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? new Date() : d;
};

/** "Dec 4, 2026" */
export function formatShortDate(iso: string | Date) {
  const d = typeof iso === 'string' ? parseDate(iso) : iso;
  return `${MONTHS[d.getMonth()]} ${d.getDate()}, ${d.getFullYear()}`;
}

/** "9:24 AM" */
export function formatTime(iso: string | Date) {
  const d = typeof iso === 'string' ? parseDate(iso) : iso;
  const h = d.getHours();
  return `${h % 12 === 0 ? 12 : h % 12}:${pad(d.getMinutes())} ${h < 12 ? 'AM' : 'PM'}`;
}

/** "Friday, December 4" */
export function formatLongDay(d: Date = new Date()) {
  return `${DAYS_LONG[d.getDay()]}, ${MONTHS_LONG[d.getMonth()]} ${d.getDate()}`;
}

/** "DEC 4" */
export function formatDayLabel(iso: string | Date) {
  const d = typeof iso === 'string' ? parseDate(iso) : iso;
  return `${MONTHS[d.getMonth()].toUpperCase()} ${d.getDate()}`;
}

/** "04 DEC 2026" - used on scrapbook date labels */
export function formatStampDate(iso: string | Date) {
  const d = typeof iso === 'string' ? parseDate(iso) : iso;
  return `${pad(d.getDate())} ${MONTHS[d.getMonth()].toUpperCase()} ${d.getFullYear()}`;
}

/** "December 2026" */
export function formatMonthYear(iso: string | Date) {
  const d = typeof iso === 'string' ? parseDate(iso) : iso;
  return `${MONTHS_LONG[d.getMonth()]} ${d.getFullYear()}`;
}

export function dayKey(d: Date = new Date()) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function greetingFor(d: Date = new Date()) {
  const h = d.getHours();
  if (h < 5) return 'Still up';
  if (h < 12) return 'Good morning';
  if (h < 18) return 'Good afternoon';
  return 'Good evening';
}

export function dayOfYear(d: Date = new Date()) {
  const start = new Date(d.getFullYear(), 0, 0);
  return Math.floor((d.getTime() - start.getTime()) / 86400000);
}
