// src/pages/Student/StudentGradesPage.tsx
import { useEffect, useState } from "react";
import { useAuth } from "../../contexts/AuthContext";
import { exportToCSV, exportToPDF } from "../Admin/reports/utils/reportExports";
import {
  fetchGradesByStudentId,
  fetchStudentProfileByUserId,
} from "../../services/AcademicRecordService";

interface GradeData {
  id: string;
  assignmentTitle: string;
  className: string;
  score: number;
  total: number;
  feedback?: string;
  teacherName?: string;
}

export default function StudentGradesPage() {
  const { user } = useAuth(); // ✅ use 'user', not 'currentUser'
  const [grades, setGrades] = useState<GradeData[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchGrades = async () => {
      if (!user) return;

      try {
        const student = await fetchStudentProfileByUserId(user.uid);
        setGrades(student ? (await fetchGradesByStudentId(student.studentId)) as GradeData[] : []);
      } catch (error) {
        console.error("Error loading student grades:", error);
      } finally {
        setLoading(false);
      }
    };

    fetchGrades();
  }, [user]);

  const averageScore =
    grades.length > 0
      ? (
          grades.reduce((sum, g) => sum + ((g.score || 0) / (g.total || 100)) * 100, 0) /
          grades.length
        ).toFixed(2)
      : "0";

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      {/* Header */}
      <header><p className="eyebrow">Student portal</p><h1 className="mt-1 text-3xl font-black tracking-tight text-dark">My grades</h1><p className="mt-2 text-sm text-slate-500">Review assignment results, teacher feedback, and your overall performance.</p></header>

      {loading ? (
        <div className="surface flex min-h-64 items-center justify-center text-sm text-slate-500">Loading your grades...</div>
      ) : grades.length === 0 ? (
        <p className="student-grades-empty empty-state">No grades found yet.</p>
      ) : (
        <>
          {/* Summary + Export */}
          <div className="student-grades-summary surface flex flex-col justify-between gap-3 rounded-xl border-[3px] border-blue-600 bg-white p-4 shadow-none sm:flex-row sm:items-center">
            <h2 className="text-lg font-semibold text-slate-700">
              Overall Average:{" "}
              <span className="text-blue-600 font-bold">{averageScore}%</span>
            </h2>

            <div className="flex gap-2">
              <button
                onClick={() => exportToCSV(grades, "My_Grades_Report")}
                className="rounded-lg bg-emerald-600 px-3 py-2 text-sm font-semibold text-white transition hover:bg-emerald-700"
              >
                Export CSV
              </button>
              <button
                onClick={() => exportToPDF(grades, "My_Grades_Report")}
                className="rounded-lg bg-red-600 px-3 py-2 text-sm font-semibold text-white transition hover:bg-red-700"
              >
                Export PDF
              </button>
            </div>
          </div>

          {/* Table */}
          <div className="student-grades-table table-container rounded-xl border-[3px] border-violet-600 bg-white shadow-none">
            <table className="min-w-full">
              <thead className="bg-slate-100 text-slate-700">
                <tr>
                  <th className="px-4 py-2 border text-left">Assignment</th>
                  <th className="px-4 py-2 border text-left">Class</th>
                  <th className="px-4 py-2 border text-center">Score</th>
                  <th className="px-4 py-2 border text-center">Total</th>
                  <th className="px-4 py-2 border text-left">Feedback</th>
                  <th className="px-4 py-2 border text-left">Teacher</th>
                </tr>
              </thead>
              <tbody>
                {grades.map((grade) => (
                  <tr
                    key={grade.id}
                    className="hover:bg-slate-50 transition border-b last:border-none"
                  >
                    <td className="px-4 py-2 border">{grade.assignmentTitle || "—"}</td>
                    <td className="px-4 py-2 border">{grade.className || "—"}</td>
                    <td className="px-4 py-2 border text-center font-medium text-blue-700">
                      {grade.score ?? "—"}
                    </td>
                    <td className="px-4 py-2 border text-center">{grade.total ?? "—"}</td>
                    <td className="px-4 py-2 border text-slate-700">
                      {grade.feedback || "—"}
                    </td>
                    <td className="px-4 py-2 border text-slate-700">
                      {grade.teacherName || "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
