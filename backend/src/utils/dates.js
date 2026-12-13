const VN_TZ = 'Asia/Ho_Chi_Minh';
const VN_OFFSET = '+07:00';

export function isValidDate(value) {
  return value instanceof Date && !Number.isNaN(value.getTime());
}

/**
 * Ngày chỉ có "YYYY-MM-DD" được hiểu là 12:00 trưa giờ VN để không bị lệch
 * sang ngày khác khi server chạy múi giờ UTC.
 */
export function parseDateInput(value) {
  if (value instanceof Date) return value;
  if (typeof value !== 'string') return new Date(Number.NaN);
  const text = value.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(text)) {
    return new Date(`${text}T12:00:00${VN_OFFSET}`);
  }
  return new Date(text);
}

export function todayVN(now = new Date()) {
  return formatDateVN(now);
}

export function formatDateVN(date) {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: VN_TZ,
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).formatToParts(date);
  const get = (type) => parts.find((p) => p.type === type)?.value ?? '';
  return `${get('year')}-${get('month')}-${get('day')}`;
}

export function formatDateShortVN(date) {
  const [, month, day] = formatDateVN(date).split('-');
  return `${day}/${month}`;
}

export function currentMonthVN(now = new Date()) {
  return formatDateVN(now).slice(0, 7);
}

export function isValidMonth(month) {
  return typeof month === 'string' && /^\d{4}-(0[1-9]|1[0-2])$/.test(month);
}

export function monthLabel(month) {
  const [year, m] = month.split('-').map(Number);
  return `Tháng ${m}/${year}`;
}

export function monthRange(month) {
  const [year, m] = month.split('-').map(Number);
  const nextYear = m === 12 ? year + 1 : year;
  const nextMonth = m === 12 ? 1 : m + 1;
  return {
    from: new Date(`${month}-01T00:00:00${VN_OFFSET}`),
    to: new Date(
      `${nextYear}-${String(nextMonth).padStart(2, '0')}-01T00:00:00${VN_OFFSET}`,
    ),
  };
}

export function previousMonth(month) {
  const [year, m] = month.split('-').map(Number);
  const prevYear = m === 1 ? year - 1 : year;
  const prevM = m === 1 ? 12 : m - 1;
  return `${prevYear}-${String(prevM).padStart(2, '0')}`;
}

export function lastMonths(month, count) {
  const months = [];
  let cursor = month;
  for (let i = 0; i < count; i += 1) {
    months.unshift(cursor);
    cursor = previousMonth(cursor);
  }
  return months;
}
