// src/pages/Admin/Reports/PerformanceReport.tsx
import React, { useEffect, useState } from "react";
import { fetchStudents } from "../../../services/StudentService";
import { fetchClasses } from "../../../services/ClassService";
import { fetchExams } from "../../../services/ExamService";
import { fetchPerformanceData } from "../../../services/PerformanceService";
import { exportToCSV, exportToPDF } from "./utils/reportExports";

const PerformanceReport: React.FC = () => {
  const [classes, setClasses] = useState<any[]>([]);
  const [students, setStudents] = useState<any[]>([]);
  const [exams, setExams] = useState<any[]>([]);
  const [selectedClass, setSelectedClass] = useState("");
  const [selectedStudent, setSelectedStudent] = useState("");
  const [selectedExam, setSelectedExam] = useState("");
  const [performance, setPerformance] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadingFilters, setLoadingFilters] = useState(true);
  const [error, setError] = useState("");

  // Load dropdown data
  useEffect(() => {
    const loadData = async () => {
      try {
        const [classData, studentData, examData] = await Promise.all([
          fetchClasses(),
          fetchStudents(),
          fetchExams(),
        ]);
        const classMap = new Map<string, any>();
        [...(classData as any[]), ...(studentData as any[]).map((student) => ({ classId: student.classId, name: student.className || student.classId }))].forEach((item: any) => {
          const id = String(item.classId || item.id || "");
          if (id) classMap.set(id, { ...item, classId: id, name: item.name || item.className || id });
        });
        setClasses([...classMap.values()]);
        setStudents(studentData);
        setExams(examData);
      } catch (err) {
        console.error("Error loading performance report data:", err);
        setError("Unable to load performance report filters. Please refresh and try again.");
      } finally {
        setLoadingFilters(false);
      }
    };
    loadData();
  }, []);

  // Load performance data
  const loadReport = async () => {
    if (!selectedClass || !selectedExam) {
      setError("Select both a class and an exam before generating the report.");
      return;
    }

    setLoading(true); setError("");
    try {
      const data = await fetchPerformanceData(
        selectedClass,
        selectedExam,
        selectedStudent || null
      );
      setPerformance(data);
    } catch (err) {
      console.error("Error fetching performance data:", err);
      setError("Unable to load performance data for the selected filters.");
    } finally {
      setLoading(false);
    }
  };

  // Filter students to selected class only
  const filteredStudents = students.filter((s) => String(s.classId || "") === selectedClass);

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <header><p className="eyebrow">Insights and reporting</p><h1 className="mt-1 text-3xl font-black tracking-tight text-dark">Performance report</h1><p className="mt-2 text-sm text-slate-500">Analyze learner performance by class, student, and examination.</p></header>

      {error && <p className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
      {/* Filters */}
      <div className="surface grid gap-3 p-4 md:grid-cols-2 xl:grid-cols-4">
        {/* Class */}
        <select
          value={selectedClass}
          disabled={loadingFilters}
          onChange={(e) => {
            setSelectedClass(e.target.value);
            setSelectedStudent(""); // reset student filter
          }}
          className="input"
        >
          <option value="">Select Class</option>
          {classes.map((cls) => (
            <option key={cls.classId || cls.id} value={cls.classId || cls.id}>
              {cls.name || cls.className || cls.classId || cls.id}
            </option>
          ))}
        </select>

        {/* Student */}
        <select
          value={selectedStudent}
          onChange={(e) => setSelectedStudent(e.target.value)}
          className="input"
          disabled={!selectedClass}
        >
          <option value="">All Students</option>
          {filteredStudents.map((s) => (
              <option key={s.studentId || s.id} value={s.studentId || s.id}>
              {s.name || s.displayName || s.studentName || s.studentId || s.id}
            </option>
          ))}
        </select>

        {/* Exam */}
        <select
          value={selectedExam}
          onChange={(e) => setSelectedExam(e.target.value)}
          className="input"
        >
          <option value="">Select Exam</option>
          {exams.map((ex) => (
            <option key={ex.id} value={ex.id}>
              {ex.name}
            </option>
          ))}
        </select>

        <button
          onClick={loadReport}
          className="btn-primary"
        >
          Generate Report
        </button>
      </div>

      {/* Data */}
      {loading ? (
        <div className="surface flex min-h-40 items-center justify-center text-sm text-slate-500">Loading performance data...</div>
      ) : performance.length === 0 ? (
        <p className="empty-state">No data found for the selected filters.</p>
      ) : (
        <>
          <div className="table-container"><table className="min-w-full text-sm">
            <thead className="bg-slate-100 text-slate-700">
              <tr>
                <th className="p-2 border">Student</th>
                <th className="p-2 border">Subject</th>
                <th className="p-2 border">Mark</th>
                <th className="p-2 border">Average</th>
              </tr>
            </thead>
            <tbody>
              {performance.map((row, i) => (
                <tr key={i}>
                  <td className="p-2 border">{row.studentName}</td>
                  <td className="p-2 border">{row.subject}</td>
                  <td className="p-2 border text-center">{row.mark}</td>
                  <td className="p-2 border text-center">{row.average}</td>
                </tr>
              ))}
            </tbody>
          </table></div>

          <div className="flex gap-2 mt-4">
            <button
              onClick={() => exportToCSV(performance, "Performance_Report")}
              className="rounded-lg bg-emerald-600 px-3 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700"
            >
              Export CSV
            </button>
            <button
              onClick={() => exportToPDF(performance, "Performance_Report")}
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

export default PerformanceReport;
