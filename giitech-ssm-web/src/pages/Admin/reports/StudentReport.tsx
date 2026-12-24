// src/pages/Admin/reports/StudentReport.tsx
import React, { useEffect, useState } from "react";
import { fetchStudents } from "../../../services/StudentService";
import { getDepartments } from "../../../services/departmentService";
import { fetchAcademicOptions, matchesAcademicOption } from "../../../services/DirectoryService";
import type { AcademicOption } from "../../../services/DirectoryService";
import { exportToCSV, exportToPDF } from "./utils/reportExports";
import type { ReportColumn } from "./utils/reportExports";

type DirectoryRow = {
  [key: string]: unknown;
  id?: string;
  studentId?: string;
  name?: string;
  displayName?: string;
  studentName?: string;
  gender?: string;
  classId?: string;
  class?: string;
  className?: string;
  classLabel?: string;
  streamId?: string;
  stream?: string;
  streamName?: string;
  streamLabel?: string;
  departmentId?: string;
  department?: string;
  departmentName?: string;
};
type AcademicRow = AcademicOption & Record<string, unknown>;

const firstText = (...values: unknown[]) => values.find((value) => typeof value === "string" && value.trim())?.toString().trim() || "";
const rowOf = (value: unknown) => value && typeof value === "object" ? value as Record<string, unknown> : undefined;
const departmentLabel = (value: unknown) => { const row = rowOf(value); return firstText(row?.name, row?.departmentName, row?.department) || "Unnamed department"; };
const classLabel = (value: unknown) => { const row = rowOf(value); return firstText(row?.name, row?.className, row?.class, row?.classLabel) || "Unnamed class"; };
const streamLabel = (value: unknown) => { const row = rowOf(value); return firstText(row?.name, row?.streamName, row?.stream, row?.streamLabel) || "Unnamed stream"; };

const StudentReport: React.FC = () => {
  const [students, setStudents] = useState<DirectoryRow[]>([]);
  const [filtered, setFiltered] = useState<DirectoryRow[]>([]);
  const [departments, setDepartments] = useState<AcademicRow[]>([]);
  const [classes, setClasses] = useState<AcademicRow[]>([]);
  const [streams, setStreams] = useState<AcademicRow[]>([]);

  const [selectedDept, setSelectedDept] = useState("");
  const [selectedClass, setSelectedClass] = useState("");
  const [selectedStream, setSelectedStream] = useState("");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Load data
  useEffect(() => {
    const loadData = async () => {
      try {
        const [stds, depts, academicOptions] = await Promise.all([
          fetchStudents(),
          getDepartments(),
          fetchAcademicOptions(),
        ]);
        setStudents(stds);
        setDepartments(depts as AcademicRow[]);
        setClasses(academicOptions.classes as AcademicRow[]);
        setStreams(academicOptions.streams as AcademicRow[]);
        setFiltered(stds);
      } catch (error) {
        console.error("Error loading student report:", error);
        setError("Unable to load student report data. Please refresh and try again.");
      } finally {
        setLoading(false);
      }
    };
    loadData();
  }, []);

  // Apply filters and search
  useEffect(() => {
    const matchesOption = (record: unknown, selectedValue: string, options: AcademicRow[], idKeys: string[]) => {
      if (!selectedValue) return true;
      const option = options.find((item) => idKeys.some((key) => String(item?.[key] || "") === selectedValue));
      const accepted = new Set([selectedValue, ...idKeys.map((key) => String(option?.[key] || "")).filter(Boolean)]);
      if (record !== null && typeof record !== "object") return accepted.has(String(record));
      const recordObject = record as DirectoryRow;
      return idKeys.some((key) => accepted.has(String(recordObject?.[key] || ""))) || accepted.has(String(recordObject?.className || recordObject?.streamName || ""));
    };
    let result = students;
    if (selectedDept) result = result.filter((s) => matchesOption(s.departmentId || s.department, selectedDept, departments, ["departmentId", "id", "name", "department"]));
    if (selectedClass) result = result.filter((s) => matchesOption(s, selectedClass, classes, ["classId", "id", "name", "className"]));
    if (selectedStream) result = result.filter((s) => matchesOption(s, selectedStream, streams, ["streamId", "id", "name", "stream"]));
    if (search.trim()) {
      const query = search.toLowerCase();
      result = result.filter(
        (s) =>
          String(s.name || s.displayName || s.studentName || "").toLowerCase().includes(query) ||
          String(s.studentId || s.id || "").toLowerCase().includes(query)
      );
    }
    setFiltered(result);
  }, [classes, departments, streams, students, selectedDept, selectedClass, selectedStream, search]);

  const classId = (value: unknown) => { const row = rowOf(value); return String(row?.classId || row?.id || ""); };
  const className = (value: unknown) => classLabel(value);
  const optionMatches = (value: unknown, selected: string, options: AcademicRow[], keys: string[]) => {
    if (!selected) return true;
    const option = options.find((item) => keys.some((key) => String(item?.[key] || "") === selected));
    const accepted = new Set([selected, ...keys.map((key) => String(option?.[key] || "")).filter(Boolean)]);
    return accepted.has(String(value || ""));
  };
  const classEntries: [string, AcademicRow][] = [
    ...classes.map((item): [string, AcademicRow] => [classId(item), item]),
    ...students.filter((student) => !selectedDept || matchesAcademicOption(student.departmentId || student.department, selectedDept, departments)).map((student): [string, AcademicRow] => {
      const value = String(student.classId || student.class || student.className || "");
      return [value, { id: value, classId: value, name: classLabel(student) } as AcademicRow];
    }),
  ].filter(([id]) => Boolean(id));
  const availableClasses = Array.from(new Map<string, AcademicRow>(classEntries).values()).filter((item) => !selectedDept || students.some((student) => matchesAcademicOption(student.departmentId || student.department, selectedDept, departments) && matchesAcademicOption(student.classId || student.class || student.className, classId(item), classes)));

  const studentStreamEntries: [string, AcademicRow][] = students
    .filter((student) => (!selectedDept || optionMatches(student.departmentId || student.department, selectedDept, departments, ["departmentId", "id", "name", "department"])) && (!selectedClass || optionMatches(String(student.classId || student.class || student.className || ""), selectedClass, classes, ["classId", "id", "name", "className"])))
    .map((student): [string, AcademicRow] => {
      const value = String(student.streamId || student.stream || student.streamName || "");
      return [value, { id: value, streamId: value, name: streamLabel(student), classId: String(student.classId || student.class || student.className || "") } as AcademicRow];
    }).filter(([value]) => Boolean(value));
  const studentStreamOptions = Array.from(new Map<string, AcademicRow>(studentStreamEntries).values());
  const availableStreams = [...streams, ...studentStreamOptions].filter((stream, index, list) => list.findIndex((item) => String(item.streamId || item.id || item.name) === String(stream.streamId || stream.id || stream.name)) === index).filter((stream) => {
    const streamClassId = String(stream.classId || stream.class || "");
    const streamClassMatches = !selectedClass || optionMatches(streamClassId, selectedClass, classes, ["classId", "id", "name", "className"]);
    return streamClassMatches && (!selectedDept || students.some((student) => matchesAcademicOption(student.classId || student.class || student.className, streamClassId, classes) && matchesAcademicOption(student.departmentId || student.department, selectedDept, departments)));
  });
  const displayedStudents = !selectedDept && !selectedClass && !selectedStream && !search.trim() ? students : filtered;
  const reportColumns: ReportColumn[] = [
    { key: "studentId", label: "Student ID", value: (row) => row.studentId || row.id || "-" },
    { key: "name", label: "Name", value: (row) => row.name || row.displayName || row.studentName || "-" },
    { key: "gender", label: "Sex", value: (row) => row.gender || "-" },
    { key: "department", label: "Department", value: (row) => departmentLabel(departments.find((d) => [d.departmentId, d.id, d.name].filter(Boolean).map(String).includes(String(row.departmentId || row.department)))) },
    { key: "class", label: "Class", value: (row) => className(classes.find((item) => [item.classId, item.id, item.name].filter(Boolean).map(String).includes(String(row.classId || row.class || row.className)))) },
    { key: "stream", label: "Stream", value: (row) => streamLabel(streams.find((item) => [item.streamId, item.id, item.name].filter(Boolean).map(String).includes(String(row.streamId || row.stream || row.streamName)))) },
  ];

  if (loading)
    return <div className="surface flex min-h-64 items-center justify-center text-sm text-slate-500">Loading student data...</div>;

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <header><p className="eyebrow">Insights and reporting</p><h1 className="mt-1 text-3xl font-black tracking-tight text-dark">Learner enrollment report</h1><p className="mt-2 text-sm text-slate-500">Review enrolled learners by department, class, stream, or individual learner.</p></header>

      {error && <p className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
      {/* Filters */}
      <div className="surface grid gap-4 p-5 md:grid-cols-2 xl:grid-cols-4">
        <select
          value={selectedDept}
          onChange={(e) => setSelectedDept(e.target.value)}
          className="input"
        >
          <option value="">All Departments</option>
          {departments.map((d) => (
            <option key={d.departmentId || d.id || d.name} value={d.departmentId || d.id || d.name}>
              {departmentLabel(d)}
            </option>
          ))}
        </select>

        <select
          value={selectedClass}
          onChange={(e) => setSelectedClass(e.target.value)}
          className="input"
        >
          <option value="">All Classes</option>
          {availableClasses.map((c) => (
              <option key={classId(c)} value={classId(c)}>
                {className(c)}
              </option>
            ))}
        </select>

        <select
          value={selectedStream}
          onChange={(e) => setSelectedStream(e.target.value)}
          className="input"
        >
          <option value="">All Streams</option>
          {availableStreams.map((s) => (
              <option key={s.streamId || s.id || s.name} value={s.streamId || s.id || s.name}>
                {streamLabel(s)}
              </option>
            ))}
        </select>

        <input
          type="text"
          placeholder="Search student..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="input"
        />
      </div>

      {/* Export buttons */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-slate-500">Showing <strong className="text-slate-700">{displayedStudents.length}</strong> of {students.length} learners</p>
        <div className="flex flex-wrap gap-2">
        <button
          onClick={() => exportToCSV(displayedStudents, "Learner_Enrollment_Report", reportColumns)}
          className="rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700"
        >
          Export CSV
        </button>
        <button
          onClick={() => exportToPDF(displayedStudents, "Learner_Enrollment_Report", reportColumns, "Learner enrollment report")}
          className="rounded-lg bg-red-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-red-700"
        >
          Export PDF
        </button></div>
      </div>

      {/* Table */}
      <div className="table-container">
        <table className="min-w-full text-sm">
          <thead className="bg-slate-100 text-slate-700">
            <tr className="text-xs uppercase tracking-wide">
              <th className="p-2 border text-left">Learner ID</th>
              <th className="p-2 border text-left">Name</th>
              <th className="p-2 border text-left">Gender</th>
              <th className="p-2 border text-left">Department</th>
              <th className="p-2 border text-left">Class</th>
              <th className="p-2 border text-left">Stream</th>
            </tr>
          </thead>
          <tbody>
            {displayedStudents.length === 0 ? (
              <tr>
                <td colSpan={6} className="p-4 text-center text-slate-500">
                  No students found.
                </td>
              </tr>
            ) : (
              displayedStudents.map((s) => (
                <tr key={s.id} className="border-b hover:bg-slate-50">
                  <td className="p-2 border text-slate-500">{s.studentId}</td>
                  <td className="p-2 border">{s.name || s.displayName || s.studentName || "-"}</td>
                  <td className="p-2 border">{s.gender || "—"}</td>
                  <td className="p-2 border">
                    {departmentLabel(departments.find((d) => (d.departmentId || d.id) === (s.departmentId || s.department)))}
                  </td>
                  <td className="p-2 border">
                    {className(classes.find((c) => classId(c) === s.classId) || { classId: s.classId }) || "-"}
                  </td>
                  <td className="p-2 border">
                    {streamLabel(streams.find((st) => (st.streamId || st.id) === (s.streamId || s.stream)))}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default StudentReport;
