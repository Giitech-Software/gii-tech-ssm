import React, { useEffect, useState } from "react";
import { fetchClasses } from "../../../services/ClassService";
import { fetchAttendanceSummary } from "../../../services/AttendanceService";
import { exportToCSV, exportToPDF } from "./utils/reportExports";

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

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <header><p className="eyebrow">Insights and reporting</p><h1 className="mt-1 text-3xl font-black tracking-tight text-dark">Attendance report</h1><p className="mt-2 text-sm text-slate-500">Review attendance totals and participation rates by learner.</p></header>

      <div className="surface flex flex-col gap-3 p-4 sm:flex-row sm:items-end">
        <select
          value={selectedClass}
          onChange={(e) => setSelectedClass(e.target.value)}
          className="input sm:min-w-64"
        >
          <option value="">Select Class</option>
          {classes.map((cls) => (
            <option key={cls.classId} value={cls.classId}>
              {cls.name}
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
          <div className="table-container"><table className="min-w-full text-sm">
            <thead className="bg-slate-100">
              <tr>
                <th className="p-2 border">Student</th>
                <th className="p-2 border">Days Present</th>
                <th className="p-2 border">Total Days</th>
                <th className="p-2 border">Attendance %</th>
              </tr>
            </thead>
            <tbody>
              {summary.map((s, i) => (
                <tr key={i}>
                  <td className="p-2 border">{s.studentName}</td>
                  <td className="p-2 border">{s.present}</td>
                  <td className="p-2 border">{s.total}</td>
                  <td className="p-2 border">{((s.present / s.total) * 100).toFixed(1)}%</td>
                </tr>
              ))}
            </tbody>
          </table></div>

          <div className="flex gap-2 mt-4">
            <button
              onClick={() => exportToCSV(summary, "Attendance_Report")}
              className="rounded-lg bg-emerald-600 px-3 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700"
            >
              Export CSV
            </button>
            <button
              onClick={() => exportToPDF(summary, "Attendance_Report")}
              className="rounded-lg bg-red-600 px-3 py-2.5 text-sm font-semibold text-white hover:bg-red-700"
            >
              Export PDF
            </button>
          </div>
        </>
      )}
    </div>
  );
};

export default AttendanceReport;


