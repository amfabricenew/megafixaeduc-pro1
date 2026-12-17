// Shared helpers for normalizing school timetable times and detecting strict overlaps.
// Adjacent slots where endA === startB (e.g. 08:00-10:00 and 10:00-12:00, or 10h00 and 10h)
// are strictly consecutive and NEVER treated as scheduling conflicts.

/**
 * Parses any common timetable string ("08:00", "8h", "08h00", "10h30", "10:30")
 * into total minutes from midnight (0..1440), or null if invalid.
 */
export function parseTimeToMinutes(val: string | number | null | undefined): number | null {
  if (val === null || val === undefined) return null;
  if (typeof val === 'number') {
    if (!Number.isFinite(val)) return null;
    return val >= 0 && val <= 24 ? Math.round(val * 60) : Math.round(val);
  }
  const str = String(val).trim().toLowerCase();
  if (!str) return null;

  // Match HH:MM, HHhMM, or HHh (e.g. "08:00", "8:30", "08h00", "10h", "8h")
  const match = str.match(/^(\d{1,2})\s*(?:[:h]\s*(\d{1,2})?)?$/i);
  if (!match) return null;

  const hours = parseInt(match[1], 10);
  const minutes = match[2] !== undefined && match[2] !== '' ? parseInt(match[2], 10) : 0;
  if (isNaN(hours) || isNaN(minutes) || hours < 0 || hours > 24 || minutes < 0 || minutes >= 60) {
    return null;
  }
  if (hours === 24 && minutes > 0) return null;
  return hours * 60 + minutes;
}

/**
 * Returns true if two intervals [startA, endA) and [startB, endB) strictly overlap.
 * Boundary-touching intervals (endA === startB or endB === startA) return false (no conflict).
 */
export function timeRangesOverlap(
  startA: string | number | null | undefined,
  endA: string | number | null | undefined,
  startB: string | number | null | undefined,
  endB: string | number | null | undefined
): boolean {
  const sA = parseTimeToMinutes(startA);
  const eA = parseTimeToMinutes(endA);
  const sB = parseTimeToMinutes(startB);
  const eB = parseTimeToMinutes(endB);

  if (sA === null || eA === null || sB === null || eB === null) return false;
  if (eA <= sA || eB <= sB) return false;

  return sA < eB && eA > sB;
}

/**
 * Normalizes a day name for consistent comparisons.
 */
export function normalizeDayName(day: string | null | undefined): string {
  return String(day || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toLowerCase();
}

/**
 * Converts a stored time value (e.g. "08:00", "8h", "08h30") to the Timetable <select> option format:
 * "08h" when minutes === 0, or "08h30" when minutes > 0.
 */
export function formatToTimetableHour(val: string | null | undefined): string {
  if (!val) return '';
  const mins = parseTimeToMinutes(val);
  if (mins === null) return String(val).trim();
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  const hh = String(h).padStart(2, '0');
  return m === 0 ? `${hh}h` : `${hh}h${String(m).padStart(2, '0')}`;
}
