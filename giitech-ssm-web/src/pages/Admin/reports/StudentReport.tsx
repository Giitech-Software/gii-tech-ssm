// src/pages/Admin/reports/StudentReport.tsx
import React, { useEffect, useState } from "react";
import { fetchStudents } from "../../../services/StudentService";
import { getDepartments } from "../../../services/departmentService";
import { fetchAcademicOptions, matchesAcademicOption } from "../../../services/DirectoryService";
import { exportToCSV, exportToPDF } from "./utils/reportExports";
import type { ReportColumn } from "./utils/reportExports";

const StudentReport: React.FC = () => {
  const [students, setStudents] = useState<any[]>([]);
  const [filtered, setFiltered] = useState<any[]>([]);
  const [departments, setDepartments] = useState<any[]>([]);
  const [classes, setClasses] = useState<any[]>([]);
  const [streams, setStreams] = useState<any[]>([]);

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
        setDepartments(depts);
        setClasses(academicOptions.classes);
        setStreams(academicOptions.streams);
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
    const matchesOption = (record: any, selectedValue: string, options: any[], idKeys: string[]) => {
      if (!selectedValue) return true;
      const option = options.find((item) => idKeys.some((key) => String(item?.[key] || "") === selectedValue));
      const accepted = new Set([selectedValue, ...idKeys.map((key) => String(option?.[key] || "")).filter(Boolean)]);
      if (record !== null && typeof record !== "object") return accepted.has(String(record));
      return idKeys.some((key) => accepted.has(String(record?.[key] || ""))) || accepted.has(String(record?.className || record?.streamName || ""));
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
  }, [classes, streams, students, selectedDept, selectedClass, selectedStream, search]);

  const classId = (value: any) => String(value?.classId || value?.id || "");
  const className = (value: any) => String(value?.name || value?.className || value?.class || value?.classId || value?.id || "");
  const optionMatches = (value: any, selected: string, options: any[], keys: string[]) => {
    if (!selected) return true;
    const option = options.find((item) => keys.some((key) => String(item?.[key] || "") === selected));
    const accepted = new Set([selected, ...keys.map((key) => String(option?.[key] || "")).filter(Boolean)]);
    return accepted.has(String(value || ""));
  };
  const availableClasses = Array.from(new Map([
    ...classes.map((item) => [classId(item), item] as const),
    ...students.filter((student) => !selectedDept || String(student.departmentId || student.department || "") === selectedDept).map((student) => {
      const value = String(student.classId || student.class || student.className || "");
      return [value, { classId: value, name: String(student.className || student.class || student.classId || "") }] as const;
    }),
  ].filter(([id]) => Boolean(id))).values()).filter((item) => !selectedDept || students.some((student) => matchesAcademicOption(student.departmentId || student.department, selectedDept, departments) && matchesAcademicOption(student.classId || student.class || student.className, classId(item), classes)));

  const studentStreamOptions = Array.from(new Map(students
    .filter((student) => (!selectedDept || optionMatches(student.departmentId || student.department, selectedDept, departments, ["departmentId", "id", "name", "department"])) && (!selectedClass || optionMatches(String(student.classId || student.class || student.className || ""), selectedClass, classes, ["classId", "id", "name", "className"])))
    .map((student) => {
      const value = String(student.streamId || student.stream || student.streamName || "");
      return [value, { streamId: value, name: String(student.streamName || student.stream || student.streamId || ""), classId: String(student.classId || student.class || student.className || "") }] as const;
    }).filter(([value]) => Boolean(value)))).values();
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
    { key: "department", label: "Department", value: (row) => departments.find((d) => [d.departmentId, d.id, d.name].filter(Boolean).map(String).includes(String(row.departmentId || row.department)))?.name || row.department || "-" },
    { key: "class", label: "Class", value: (row) => className(classes.find((item) => [item.classId, item.id, item.name].filter(Boolean).map(String).includes(String(row.classId || row.class || row.className)))) || row.className || row.class || row.classId || "-" },
    { key: "stream", label: "Stream", value: (row) => streams.find((item) => [item.streamId, item.id, item.name].filter(Boolean).map(String).includes(String(row.streamId || row.stream || row.streamName)))?.name || row.streamName || row.stream || "-" },
  ];

  if (loading)
    return <div className="surface flex min-h-64 items-center justify-center text-sm text-slate-500">Loading student data...</div>;

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <header><p className="eyebrow">Insights and reporting</p><h1 className="mt-1 text-3xl font-black tracking-tight text-dark">Student report</h1><p className="mt-2 text-sm text-slate-500">Filter enrollment records by department, class, stream, or learner.</p></header>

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
              {d.name || d.departmentName || d.department || d.departmentId || d.id}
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
                {s.name || s.streamName || s.stream || s.streamId || s.id}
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
          onClick={() => exportToCSV(displayedStudents, "Student_Report", reportColumns)}
          className="rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700"
        >
          Export CSV
        </button>
        <button
          onClick={() => exportToPDF(displayedStudents, "Student_Report", reportColumns, "Student enrollment directory")}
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
              <th className="p-2 border text-left">Student ID</th>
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
                    {departments.find((d) => (d.departmentId || d.id) === (s.departmentId || s.department))?.name || s.department || "-"}
                  </td>
                  <td className="p-2 border">
                    {className(classes.find((c) => classId(c) === s.classId) || { classId: s.classId }) || "-"}
                  </td>
                  <td className="p-2 border">
                    {streams.find((st) => (st.streamId || st.id) === (s.streamId || s.stream))?.name || s.stream || "-"}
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
