import { useEffect, useState, type ReactNode } from "react";
import { attendanceDayStatus, getAttendanceCalendar, localDateString } from "../services/AttendancePeriodService";

export default function StaffAttendanceDayGate({ children }: { children: ReactNode }) {
  const [blocked, setBlocked] = useState<string | null>(null);
  useEffect(() => { void getAttendanceCalendar().then(calendar => setBlocked(attendanceDayStatus(localDateString(), calendar).reason || null)).catch(() => setBlocked(null)); }, []);
  if (blocked) return <main className="mx-auto max-w-xl space-y-6"><section className="surface border-2 border-amber-200 bg-amber-50 p-6"><p className="eyebrow text-amber-700">Staff operations</p><h1 className="mt-2 text-2xl font-black text-amber-900">Attendance is closed today</h1><p className="mt-2 text-sm text-amber-800">{blocked}</p></section></main>;
  return <>{children}</>;
}
