import { useEffect, useState } from "react";
import { formatUiDate } from "../../utils/dateFormatting";
import { useAuth } from "../../contexts/AuthContext";
import { getParentProfileByUserId } from "../../services/ParentService";
import {
  fetchAttendanceByStudentIds,
  fetchStudentProfilesByIds,
} from "../../services/AcademicRecordService";
import { exportToCSV, exportToPDF, type ReportColumn } from "../Admin/reports/utils/reportExports";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  ResponsiveContainer,
} from "recharts";
import { CalendarCheck2, FileDown, FileText } from "lucide-react";

interface Student {
  id: string;
  displayName: string;
  className?: string;
  stream?: string;
}

interface AttendanceRecord {
  id: string;
  studentId: string;
  date: string;
  status: "Present" | "Absent";
}

export default function ParentAttendancePage() {
  const { user } = useAuth();
  const [students, setStudents] = useState<Student[]>([]);
  const [attendance, setAttendance] = useState<AttendanceRecord[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return;

    const fetchAttendance = async () => {
      setLoading(true);
      try {
        // Find parent info
        const parentData = await getParentProfileByUserId(user.uid);

        if (parentData) {
          const studentIds = parentData.studentIds || [];

          // Fetch student details
          if (studentIds.length > 0) {
            const studentList = await fetchStudentProfilesByIds(studentIds) as Student[];
            setStudents(studentList);

            const attendanceList = await fetchAttendanceByStudentIds(studentIds);
            setAttendance(attendanceList);
          }
        }
      } catch (err) {
        console.error("Error fetching attendance:", err);
      } finally {
        setLoading(false);
      }
    };

    fetchAttendance();
  }, [user]);

  if (loading)
    return (
      <div className="surface flex min-h-64 items-center justify-center text-slate-500">
        Loading attendance data...
      </div>
    );

  // Calculate attendance percentage per student
  const summary = students.map((s) => {
    const records = attendance.filter((a) => a.studentId === s.id);
    const total = records.length;
    const present = records.filter((a) => a.status === "Present").length;
    const percentage = total > 0 ? Math.round((present / total) * 100) : 0;
    return {
      name: s.displayName,
      className: s.className,
      stream: s.stream,
      percentage,
    };
  });

  const studentForRecord = (record: AttendanceRecord) =>
    students.find((student) => String(student.id) === String(record.studentId));
  const attendanceColumns: ReportColumn[] = [
    { key: "studentName", label: "Student", value: (row) => studentForRecord(row)?.displayName || row.studentId || "-" },
    { key: "studentId", label: "Student ID", value: (row) => row.studentId || "-" },
    { key: "className", label: "Class", value: (row) => studentForRecord(row)?.className || "-" },
    { key: "stream", label: "Stream", value: (row) => studentForRecord(row)?.stream || "-" },
    { key: "date", label: "Date", value: (row) => row.date ? formatUiDate(`${row.date}T00:00:00`) : "-" },
    { key: "status", label: "Attendance status", value: (row) => row.status || "-" },
  ];

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div><p className="eyebrow">Family portal</p><h1 className="mt-1 flex items-center gap-2 text-3xl font-black tracking-tight text-dark">
            <CalendarCheck2 className="text-primary" /> Child Attendance
          </h1><p className="mt-2 text-sm text-slate-500">
            Track attendance performance and download detailed records.
          </p></div>
        </div>

        <div className="flex gap-3">
          <button
            onClick={() => exportToCSV(attendance, "Parent_Attendance_Register", attendanceColumns)}
            className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-700"
          >
            <FileDown size={18} /> CSV
          </button>
          <button
            onClick={() => exportToPDF(attendance, "Parent_Attendance_Register", attendanceColumns, "Attendance register for linked learners")}
            className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-primary-dark"
          >
            <FileText size={18} /> PDF
          </button>
        </div>
      </div>

      {/* Attendance Summary Cards */}
      {summary.length > 0 && (
        <div className="grid grid-cols-2 gap-4 md:grid-cols-3">
          {summary.map((s, idx) => {
            const accents = ["#2563EB", "#7C3AED", "#059669", "#D97706", "#DB2777"];
            const accent = accents[idx % accents.length];
            return (
            <div
              key={idx}
              style={{ borderLeftColor: accent }}
              className="surface surface-hover rounded-l-xl border border-l-4 border-slate-200 bg-white p-4 sm:p-5"
            >
              <h3 className="text-lg font-semibold" style={{ color: accent }}>
                {s.name}
              </h3>
              <p className="text-slate-600 text-sm mt-1">
                Class: {s.className || "—"} | Stream: {s.stream || "—"}
              </p>
              <p
                className={`mt-3 font-semibold ${
                  s.percentage >= 90
                    ? "text-green-600"
                    : s.percentage >= 70
                    ? "text-yellow-600"
                    : "text-red-600"
                }`}
              >
                Attendance: {s.percentage}%
              </p>
            </div>
            );
          })}
        </div>
      )}

      {/* Chart */}
      <div className="parent-attendance-chart surface rounded-xl border-[3px] border-violet-600 p-5 sm:p-6 shadow-none">
        <h2 className="text-xl font-semibold text-slate-800 mb-4">
          Attendance Overview
        </h2>

        {summary.length ? (
          <ResponsiveContainer width="100%" height={400}>
            <BarChart data={summary}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="name" />
              <YAxis />
              <Tooltip />
              <Bar dataKey="percentage" fill="#4f46e5" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        ) : (
          <p className="rounded-xl border-[3px] border-amber-600 bg-amber-50 p-6 text-center text-amber-900 italic">
            No attendance data available to display.
          </p>
        )}
      </div>

      {/* Detailed Attendance Table */}
      <div className="parent-attendance-records surface rounded-xl border-[3px] border-emerald-600 p-5 sm:p-6 shadow-none">
        <h2 className="text-xl font-semibold text-slate-800 mb-4">
          Attendance Records
        </h2>

        {attendance.length ? (
          <div className="overflow-x-auto">
            <table className="w-full border border-slate-200 rounded-lg overflow-hidden">
              <thead className="bg-slate-100">
                <tr>
                  <th className="px-4 py-2 text-left text-slate-700">Student</th>
                  <th className="px-4 py-2 text-left text-slate-700">Date</th>
                  <th className="px-4 py-2 text-left text-slate-700">Status</th>
                </tr>
              </thead>
              <tbody>
                {attendance.map((a) => (
                  <tr
                    key={a.id}
                    className="border-t border-slate-100 hover:bg-slate-50"
                  >
                    <td className="px-4 py-2">
                      {students.find((s) => s.id === a.studentId)?.displayName || "—"}
                    </td>
                    <td className="px-4 py-2 text-slate-600">
                      {formatUiDate(`${a.date}T00:00:00`)}
                    </td>
                    <td
                      className={`px-4 py-2 font-semibold ${
                        a.status === "Present"
                          ? "text-green-600"
                          : "text-red-600"
                      }`}
                    >
                      {a.status}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="rounded-xl border-[3px] border-blue-600 bg-blue-50 p-6 text-blue-900 italic">No attendance records found.</p>
        )}
      </div>
    </div>
  );
}
