import React, { useEffect, useState } from "react";
import { fetchClasses } from "../../../services/ClassService";
import { fetchAttendanceSummary } from "../../../services/AttendanceService";
import { exportToCSV, exportToPDF } from "./utils/reportExports";
import type { ReportColumn } from "./utils/reportExports";

const AttendanceReport: React.FC = () => {
  const [classes, setClasses] = useState<any[]>([]);
  const [selectedClass, setSelectedClass] = useState("");
  const [summary, setSummary] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    fetchClasses().then(setClasses);
  }, []);

  const loadSummary = async () => {
    if (!selectedClass) return alert("Select class first");
    setLoading(true);
    try {
      const data = await fetchAttendanceSummary(selectedClass);
      setSummary(data);
    } finally {
      setLoading(false);
    }
  };
  const selectedClassName = classes.find((item) => String(item.classId || item.id) === selectedClass)?.name || selectedClass;
  const attendanceRate = (row: any) => row.total ? `${((Number(row.present || 0) / Number(row.total)) * 100).toFixed(1)}%` : "0.0%";
  const reportColumns: ReportColumn[] = [
    { key: "studentName", label: "Student", value: (row) => row.studentName || row.name || row.studentId || "-" },
    { key: "studentId", label: "Student ID", value: (row) => row.studentId || row.id || "-" },
    { key: "present", label: "Days Present", value: (row) => row.present ?? 0 },
    { key: "absent", label: "Days Absent", value: (row) => Math.max(0, Number(row.total || 0) - Number(row.present || 0)) },
    { key: "total", label: "Total Days", value: (row) => row.total ?? 0 },
    { key: "attendanceRate", label: "Attendance", value: attendanceRate },
  ];

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <header><p className="eyebrow">Insights and reporting</p><h1 className="mt-1 text-3xl font-black tracking-tight text-dark">Attendance report</h1><p className="mt-2 text-sm text-slate-500">Review attendance totals and participation rates by learner.</p></header>

      <div className="surface flex flex-col gap-4 p-5 sm:flex-row sm:items-end sm:justify-between">
        <select
          value={selectedClass}
          onChange={(e) => setSelectedClass(e.target.value)}
          className="input sm:min-w-64"
        >
          <option value="">Select Class</option>
          {classes.map((cls) => (
            <option key={cls.classId || cls.id} value={cls.classId || cls.id}>
              {cls.name || cls.className || cls.class || cls.classId || cls.id}
            </option>
          ))}
        </select>
        <button
          onClick={loadSummary}
          className="btn-primary"
        >
          Generate Summary
        </button>
      </div>

      {loading ? (
        <div className="surface flex min-h-40 items-center justify-center text-sm text-slate-500">Loading attendance summary...</div>
      ) : summary.length === 0 ? (
        <p className="empty-state">No data available for the selected class.</p>
      ) : (
        <>
          <div className="surface flex flex-wrap items-center justify-between gap-4 border-l-4 border-emerald-500 p-5"><div><p className="eyebrow">Attendance summary</p><h2 className="mt-1 text-xl font-black text-dark">{selectedClassName}</h2><p className="mt-1 text-sm text-slate-500">{summary.length} learner{summary.length === 1 ? "" : "s"} · attendance overview</p></div><div className="flex flex-wrap gap-2"><button onClick={() => exportToCSV(summary, "Attendance_Report", reportColumns)} className="rounded-lg bg-emerald-600 px-3 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700">Export CSV</button><button onClick={() => exportToPDF(summary, "Attendance_Report", reportColumns, `Class: ${selectedClassName} · Attendance summary`)} className="rounded-lg bg-red-600 px-3 py-2.5 text-sm font-semibold text-white hover:bg-red-700">Export PDF</button></div></div>
          <div className="table-container"><table className="min-w-full text-sm">
            <thead className="bg-slate-100 text-xs uppercase tracking-wide text-slate-600">
              <tr>
                <th className="border p-3 text-left">Student</th>
                <th className="border p-3 text-center">Days Present</th>
                <th className="border p-3 text-center">Days Absent</th>
                <th className="border p-3 text-center">Total Days</th>
                <th className="border p-3 text-center">Attendance</th>
              </tr>
            </thead>
            <tbody>
              {summary.map((s, i) => (
                <tr key={i} className="border-b odd:bg-white even:bg-slate-50/70 hover:bg-emerald-50/40">
                  <td className="border p-3"><p className="font-semibold text-slate-800">{s.studentName || s.studentId || "Unknown learner"}</p><p className="text-xs text-slate-500">{s.studentId || "-"}</p></td>
                  <td className="border p-3 text-center font-semibold">{s.present ?? 0}</td>
                  <td className="border p-3 text-center font-semibold text-red-700">{Math.max(0, Number(s.total || 0) - Number(s.present || 0))}</td>
                  <td className="border p-3 text-center">{s.total ?? 0}</td>
                  <td className="border p-3 text-center font-bold text-emerald-700">{attendanceRate(s)}</td>
                </tr>
              ))}
            </tbody>
          </table></div>
        </>
      )}
    </div>
  );
};

export default AttendanceReport;


