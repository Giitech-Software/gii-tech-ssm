import { getAcademicTerms, getAcademicYears, type AcademicTerm, type AcademicYear } from "./AcademicYearService";

export type AttendancePeriod = "day" | "week" | "month" | "term" | "year";
export type AttendanceCalendar = { years: AcademicYear[]; terms: AcademicTerm[] };

export async function getAttendanceCalendar(): Promise<AttendanceCalendar> {
  // Staff attendance must remain usable when an older/partially migrated
  // account cannot read the academic-calendar collections. The calendar is
  // only used to apply holidays here; it is not required to identify the
  // staff member or persist their attendance record.
  try {
    const years = await getAcademicYears();
    const termGroups = await Promise.all(years.map(year => getAcademicTerms(year.id)));
    return { years, terms: termGroups.flat() };
  } catch (error) {
    console.warn("Unable to load the attendance calendar; continuing without holiday dates.", error);
    return { years: [], terms: [] };
  }
}

export function dateInRange(date: string, start: string, end: string) { return date >= start && date <= end; }

export function localDateString(value = new Date()) {
  return `${value.getFullYear()}-${String(value.getMonth() + 1).padStart(2, "0")}-${String(value.getDate()).padStart(2, "0")}`;
}

export function attendanceDayStatus(date: string, calendar: AttendanceCalendar) {
  const weekday = new Date(`${date}T12:00:00`).getDay();
  if (weekday === 0 || weekday === 6) return { allowed: false, reason: "Staff check-in and check-out are unavailable on weekends." };
  const holidayTerm = calendar.terms.find(term => (term.holidays || []).includes(date));
  if (holidayTerm) return { allowed: false, reason: "Staff check-in and check-out are unavailable on this configured holiday." };
  return { allowed: true, reason: "" };
}

export function isInstructionalDate(date: string, term?: AcademicTerm) {
  return !!term && dateInRange(date, term.startDate, term.endDate) && !(term.holidays || []).includes(date);
}

export function isTermOpenDate(date: string, term: AcademicTerm) {
  const weekday = new Date(`${date}T12:00:00`).getDay();
  return weekday >= 1 && weekday <= 5 && isInstructionalDate(date, term);
}

export function countTermOpenDays(term: AcademicTerm) {
  if (!term.startDate || !term.endDate || term.startDate > term.endDate) return 0;

  let openDays = 0;
  const current = new Date(`${term.startDate}T12:00:00`);
  const end = new Date(`${term.endDate}T12:00:00`);
  while (current <= end) {
    const date = localDateString(current);
    if (isTermOpenDate(date, term)) openDays += 1;
    current.setDate(current.getDate() + 1);
  }
  return openDays;
}

export function resolveAttendanceTerm(date: string, calendar: AttendanceCalendar) {
  const term = calendar.terms.find(item => isInstructionalDate(date, item));
  if (!term) return undefined;
  const year = calendar.years.find(item => item.id === term.academicYearId);
  return { term: term.name, termId: term.id, academicYear: year?.name || "", academicYearId: term.academicYearId };
}

export function periodBounds(period: AttendancePeriod, anchor: string, term?: AcademicTerm) {
  if (period === "term" && term) return { start: term.startDate, end: term.endDate };
  if (period === "day") return { start: anchor, end: anchor };
  const point = new Date(`${anchor}T00:00:00`); const start = new Date(point); const end = new Date(point);
  if (period === "week") { const day = point.getDay() || 7; start.setDate(point.getDate() - day + 1); end.setDate(start.getDate() + 6); }
  if (period === "month") { start.setDate(1); end.setMonth(start.getMonth() + 1); end.setDate(0); }
  if (period === "year") { start.setMonth(0, 1); end.setMonth(11, 31); }
  const iso = (value: Date) => value.toISOString().slice(0, 10);
  return { start: iso(start), end: iso(end) };
}
