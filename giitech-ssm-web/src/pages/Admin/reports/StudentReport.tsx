// src/pages/Admin/reports/StudentReport.tsx
import React, { useEffect, useState } from "react";
import { fetchStudents } from "../../../services/StudentService";
import { getDepartments } from "../../../services/departmentService";
import { fetchAcademicOptions } from "../../../services/DirectoryService";
import { exportToCSV, exportToPDF } from "./utils/reportExports";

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
    const valueOf = (record: any, ...keys: string[]) => keys.map((key) => record?.[key]).find((value) => value !== undefined && value !== null && String(value).trim() !== "") || "";
    const matchesOption = (record: any, selectedValue: string, options: any[], idKeys: string[]) => {
      if (!selectedValue) return true;
      const option = options.find((item) => idKeys.some((key) => String(item?.[key] || "") === selectedValue));
      const accepted = new Set([selectedValue, ...idKeys.map((key) => String(option?.[key] || "")).filter(Boolean)]);
      return idKeys.some((key) => accepted.has(String(record?.[key] || "")));
    };
    let result = students;
    if (selectedDept) result = result.filter((s) => String(valueOf(s, "departmentId", "department")).trim() === selectedDept);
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
  const className = (value: any) => String(value?.name || value?.className || value?.classId || value?.id || "");
  const availableClasses = Array.from(new Map([
    ...classes.map((item) => [classId(item), item] as const),
    ...students.filter((student) => !selectedDept || student.departmentId === selectedDept).map((student) => [String(student.classId || ""), { classId: String(student.classId || ""), name: String(student.className || student.classId || "") }] as const),
  ].filter(([id]) => Boolean(id))).values()).filter((item) => !selectedDept || item.departmentId === selectedDept || students.some((student) => String(student.classId || student.class || "") === classId(item) && String(student.departmentId || student.department || "") === selectedDept));

  const availableStreams = streams.filter((stream) => {
    const streamClassId = String(stream.classId || stream.class || "");
    return (!selectedClass || streamClassId === selectedClass) && (!selectedDept || students.some((student) => String(student.classId || student.class || "") === streamClassId && String(student.departmentId || student.department || "") === selectedDept));
  });
  const displayedStudents = !selectedDept && !selectedClass && !selectedStream && !search.trim() ? students : filtered;

  if (loading)
    return <div className="surface flex min-h-64 items-center justify-center text-sm text-slate-500">Loading student data...</div>;

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <header><p className="eyebrow">Insights and reporting</p><h1 className="mt-1 text-3xl font-black tracking-tight text-dark">Student report</h1><p className="mt-2 text-sm text-slate-500">Filter enrollment records by department, class, stream, or learner.</p></header>

      {error && <p className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
      {/* Filters */}
      <div className="surface grid gap-3 p-4 md:grid-cols-2 xl:grid-cols-4">
        <select
          value={selectedDept}
          onChange={(e) => setSelectedDept(e.target.value)}
          className="input"
        >
          <option value="">All Departments</option>
          {departments.map((d) => (
            <option key={d.departmentId} value={d.departmentId}>
              {d.name}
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
              <option key={s.streamId || s.id} value={s.streamId || s.id}>
                {s.name}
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
      <div className="flex flex-wrap gap-2">
        <button
          onClick={() => exportToCSV(displayedStudents, "Student_Report")}
          className="rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700"
        >
          Export CSV
        </button>
        <button
          onClick={() => exportToPDF(displayedStudents, "Student_Report")}
          className="rounded-lg bg-red-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-red-700"
        >
          Export PDF
        </button>
      </div>

      {/* Table */}
      <div className="table-container">
        <table className="min-w-full">
          <thead className="bg-slate-100 text-slate-700">
            <tr>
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
