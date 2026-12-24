// src/pages/Admin/Reports/PerformanceReport.tsx
import React, { useEffect, useState } from "react";
import { fetchStudents } from "../../../services/StudentService";
import { fetchClasses } from "../../../services/ClassService";
import { fetchExams } from "../../../services/ExamService";
import { fetchPerformanceData } from "../../../services/PerformanceService";
import { exportToCSV, exportToPDF } from "./utils/reportExports";
import type { ReportColumn } from "./utils/reportExports";

type LookupRecord = Record<string, unknown>;

const asRecord = (value: unknown): LookupRecord => (
  value && typeof value === "object" ? value as LookupRecord : {}
);

const firstText = (...values: unknown[]) => values.find(
  (value): value is string => typeof value === "string" && value.trim().length > 0,
)?.trim();

const classLabel = (value: unknown) => {
  const record = asRecord(value);
  return firstText(record.name, record.className, record.class, record.label) || "Unnamed class";
};

const studentLabel = (value: unknown) => {
  const record = asRecord(value);
  const combinedName = [record.firstName, record.lastName]
    .filter((part): part is string => typeof part === "string" && part.trim().length > 0)
    .join(" ");
  return firstText(record.name, record.displayName, record.studentName, record.fullName, combinedName) || "Unnamed learner";
};

const examLabel = (value: unknown) => {
  const record = asRecord(value);
  return firstText(record.name, record.title, record.examName, record.label) || "Unnamed examination";
};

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
        [...(classData as any[]), ...(studentData as any[]).map((student) => ({ classId: student.classId, name: student.className || student.class }))].forEach((item: any) => {
          const id = String(item.classId || item.id || "");
          if (id) {
            const existingClass = classMap.get(id);
            classMap.set(id, {
              ...item,
              classId: id,
              name: firstText(classLabel(item) === "Unnamed class" ? "" : classLabel(item), existingClass?.name) || "Unnamed class",
            });
          }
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
  const selectedClassOption = classes.find((cls) => String(cls.classId || cls.id || "") === selectedClass);
  const filteredStudents = students.filter((s) => [s.classId, s.class, s.className].filter(Boolean).map(String).includes(selectedClass) || [selectedClassOption?.classId, selectedClassOption?.id, selectedClassOption?.name, selectedClassOption?.className].filter(Boolean).map(String).includes(String(s.classId || s.class || s.className || "")));
  const reportColumns: ReportColumn[] = [
    { key: "studentName", label: "Student", value: (row) => row.studentName || row.name || row.displayName || row.studentId || "-" },
    { key: "studentId", label: "Student ID", value: (row) => row.studentId || row.id || "-" },
    { key: "subject", label: "Subject", value: (row) => row.subject || row.subjectName || "-" },
    { key: "mark", label: "Mark", value: (row) => row.mark ?? row.score ?? "-" },
    { key: "average", label: "Average", value: (row) => row.average ?? "-" },
  ];

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <header><p className="eyebrow">Insights and reporting</p><h1 className="mt-1 text-3xl font-black tracking-tight text-dark">Performance report</h1><p className="mt-2 text-sm text-slate-500">Analyze learner performance by class, student, and examination.</p></header>

      {error && <p className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
      {/* Filters */}
      <div className="surface grid gap-4 p-5 md:grid-cols-2 xl:grid-cols-4">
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
              {classLabel(cls)}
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
              {studentLabel(s)}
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
              {examLabel(ex)}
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
        <div className="surface border border-dashed border-slate-300 p-8 text-center"><p className="font-bold text-slate-700">No performance data found</p><p className="mt-1 text-sm text-slate-500">Select a class and exam with recorded marks, then generate the report.</p></div>
      ) : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3"><div><p className="text-sm font-bold text-slate-700">Performance results</p><p className="text-sm text-slate-500">{performance.length} record{performance.length === 1 ? "" : "s"} · {selectedClassOption ? classLabel(selectedClassOption) : "Selected class"}</p></div><div className="flex flex-wrap gap-2"><button onClick={() => exportToCSV(performance, "Performance_Report", reportColumns)} className="rounded-lg bg-emerald-600 px-3 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700">Export CSV</button><button onClick={() => exportToPDF(performance, "Performance_Report", reportColumns, `Class: ${selectedClassOption ? classLabel(selectedClassOption) : "Selected class"} · Examination performance`)} className="rounded-lg bg-red-600 px-3 py-2.5 text-sm font-semibold text-white hover:bg-red-700">Export PDF</button></div></div>
          <div className="table-container"><table className="min-w-full text-sm">
            <thead className="bg-slate-100 text-slate-700">
              <tr className="text-xs uppercase tracking-wide">
                <th className="border p-3 text-left">Student</th>
                <th className="border p-3 text-left">Subject</th>
                <th className="border p-3 text-center">Mark</th>
                <th className="border p-3 text-center">Average</th>
              </tr>
            </thead>
            <tbody>
              {performance.map((row, i) => (
                <tr key={i} className="border-b odd:bg-white even:bg-slate-50/70 hover:bg-blue-50/40">
                  <td className="border p-3 font-semibold">{row.studentName || row.name || row.displayName || row.studentId || "-"}</td>
                  <td className="border p-3">{row.subject || row.subjectName || "-"}</td>
                  <td className="border p-3 text-center font-bold">{row.mark ?? row.score ?? "-"}</td>
                  <td className="border p-3 text-center">{row.average ?? "-"}</td>
                </tr>
              ))}
            </tbody>
          </table></div>

        </>
      )}
    </div>
  );
};

export default PerformanceReport;
