import { useEffect, useMemo, useState } from "react";
import { Archive, Download, FileText, Pencil, Search, UserPlus, Users, X, UserMinus } from "lucide-react";
import { Link } from "react-router-dom";
import {
  fetchAcademicOptions,
  fetchStudentDirectory,
  updateStudentProfile,
  graduateStudentClass,
  withdrawStudent,
  type AcademicOption,
  type StudentDirectoryRecord,
  matchesAcademicOption,
} from "../../services/DirectoryService";
import { useAuth } from "../../contexts/AuthContext";
import { logActivity } from "../../utils/firestoreHelpers";
import ProfilePhotoField from "../../components/ProfilePhotoField";
import { exportToCSV, exportToPDF } from "./reports/utils/reportExports";
import { normalizeEducationLevel } from "../../utils/educationLevels";

const emptyOptions = { departments: [], classes: [], streams: [] } as {
  departments: AcademicOption[];
  classes: AcademicOption[];
  streams: AcademicOption[];
};

const statusOf = (student: StudentDirectoryRecord) => student.status || "active";

export default function StudentsDirectoryPage() {
  const { role, user } = useAuth();
  const [students, setStudents] = useState<StudentDirectoryRecord[]>([]);
  const [options, setOptions] = useState(emptyOptions);
  const [editing, setEditing] = useState<StudentDirectoryRecord | null>(null);
  const [query, setQuery] = useState("");
  const [classId, setClassId] = useState("");
  const [departmentId, setDepartmentId] = useState("");
  const [educationLevel, setEducationLevel] = useState("");
  const [streamId, setStreamId] = useState("");
  const [status, setStatus] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [graduationYear, setGraduationYear] = useState(String(new Date().getFullYear()));

  const loadData = async () => {
    setLoading(true);
    setError("");
    try {
      const [studentRecords, academicOptions] = await Promise.all([
        fetchStudentDirectory(),
        fetchAcademicOptions(),
      ]);
      setStudents(studentRecords);
      setOptions(academicOptions);
    } catch (loadError) {
      console.error(loadError);
      setError("Unable to load the student directory.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const filteredStudents = useMemo(() => {
    const term = query.trim().toLowerCase();
    return students.filter((student) => {
      const matchesTerm =
        !term ||
        student.displayName?.toLowerCase().includes(term) ||
        student.studentId?.toLowerCase().includes(term) ||
        student.email?.toLowerCase().includes(term);
      const department = options.departments.find(item => (item.departmentId || item.id) === (student.departmentId || student.department));
      const studentLevel = normalizeEducationLevel((student as StudentDirectoryRecord & { educationLevel?: string }).educationLevel || department?.educationLevel || (department as AcademicOption & { section?: string; level?: string })?.section || (department as AcademicOption & { section?: string; level?: string })?.level);
      return matchesTerm && (!educationLevel || studentLevel === normalizeEducationLevel(educationLevel)) && matchesAcademicOption(student.departmentId || student.department, departmentId, options.departments.filter(item => !educationLevel || normalizeEducationLevel(item.educationLevel) === normalizeEducationLevel(educationLevel))) && matchesAcademicOption(student.classId || student.className || student.class, classId, options.classes) && matchesAcademicOption(student.streamId || student.stream, streamId, options.streams) && (!status || statusOf(student) === status);
    });
  }, [classId, departmentId, educationLevel, options.classes, options.departments, options.streams, query, status, streamId, students]);

  const saveStudent = async () => {
    if (!editing) return;
    setSaving(true);
    try {
      const selectedClass = options.classes.find((item) => (item.classId || item.id) === editing.classId);
      const selectedStream = options.streams.find((item) => (item.streamId || item.id) === (editing.streamId || editing.stream));
      await updateStudentProfile(editing.id, {
        ...editing,
        classId: editing.classId || "",
        className: selectedClass?.name || editing.className || "",
        departmentId: editing.departmentId || "",
        department: options.departments.find((item) => (item.departmentId || item.id) === editing.departmentId)?.name || editing.department || "",
        streamId: editing.streamId || editing.stream || "",
        stream: selectedStream?.name || editing.stream || editing.streamId || "",
      });
      await logActivity(user?.uid || "", "update_student_profile", { studentId: editing.studentId || editing.id });
      setEditing(null);
      await loadData();
    } catch (saveError) {
      console.error(saveError);
      setError("Unable to save the student profile.");
    } finally {
      setSaving(false);
    }
  };

  const exportRows = filteredStudents.map((student) => ({
    Name: student.displayName || "",
    StudentID: student.studentId || student.id,
    Email: student.email || "",
    Department: student.department || student.departmentId || "",
    Class: student.classId || "",
    Stream: student.stream || student.streamId || "",
    Status: statusOf(student),
  }));

  const archiveStudent = async (student: StudentDirectoryRecord) => {
    const reason = window.prompt(`Why is ${student.displayName} withdrawing?`, "");
    if (reason === null || !window.confirm(`Move ${student.displayName}'s record to the withdrawn archive?`)) return;
    await withdrawStudent(student.id, user?.uid || "", reason);
    await logActivity(user?.uid || "", "withdraw_student_profile", { studentId: student.studentId || student.id, reason });
    await loadData();
  };

  const graduateClass = async () => {
    if (!classId || !user?.uid) return;
    const selectedClass = className({ classId } as StudentDirectoryRecord);
    if (!window.confirm(`Graduate all active learners in ${selectedClass} and move them to the archive?`)) return;
    setSaving(true);
    try {
      const count = await graduateStudentClass(classId, graduationYear.trim(), user.uid);
      setStatus("");
      await loadData();
      setError(count ? "" : "No active learners were found in this class.");
    } catch (graduateError) {
      setError(graduateError instanceof Error ? graduateError.message : "Unable to archive the graduating class.");
    } finally {
      setSaving(false);
    }
  };

  const className = (student: StudentDirectoryRecord) =>
    options.classes.find((item) => (item.classId || item.id) === student.classId)?.name || student.classId || "-";
  const streamName = (student: StudentDirectoryRecord) =>
    options.streams.find((item) => (item.streamId || item.id) === (student.streamId || student.stream))?.name ||
    student.streamId ||
    student.stream ||
    "-";

  return (
    <div className="student-directory-page space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow">Academic operations</p><h1 className="mt-1 text-3xl font-black tracking-tight text-dark">Student directory</h1>
          <p className="mt-1 text-sm text-slate-500">Maintain enrollment profiles and academic placement.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button disabled={!exportRows.length} onClick={() => exportToCSV(exportRows, "Students_List")} className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-500 px-3.5 py-2.5 text-sm font-bold text-white shadow-sm transition hover:from-emerald-700 hover:to-teal-600 disabled:cursor-not-allowed disabled:opacity-50"><Download size={16} /> CSV</button>
          <button disabled={!exportRows.length} onClick={() => exportToPDF(exportRows, "Students_List")} className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-blue-700 to-indigo-500 px-3.5 py-2.5 text-sm font-bold text-white shadow-sm transition hover:from-blue-800 hover:to-indigo-600 disabled:cursor-not-allowed disabled:opacity-50"><FileText size={16} /> PDF</button>
          {(role === "superadmin" || role === "admin") && <Link to={role === "admin" ? "/admin/create-student" : "/superadmin/create-user"} className="btn-primary"><UserPlus size={17} /> Add Student</Link>}
        </div>
      </div>

      <div className="student-directory-filters grid gap-3 rounded-2xl border-[3px] border-teal-600 bg-teal-50/70 p-4 shadow-lg md:grid-cols-3">
        <label className="relative">
          <Search className="absolute left-3 top-2.5 text-slate-400" size={17} />
          <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search name, ID, or email" className="student-directory-search input border-2 border-slate-400 pl-9" />
        </label>
        <select value={educationLevel} onChange={(event) => { setEducationLevel(event.target.value); setDepartmentId(""); setClassId(""); setStreamId(""); }} className="input"><option value="">All school sections</option><option value="preschool">Preschool</option><option value="lower_primary">Lower Primary</option><option value="upper_primary">Upper Primary</option><option value="jhs">JHS</option><option value="shs">SHS</option><option value="shts">Senior High Technical (SHTS)</option><option value="nvt">NVTI / Vocational</option></select>
        <select value={departmentId} onChange={(event) => setDepartmentId(event.target.value)} className="input"><option value="">All departments / fields</option>{options.departments.filter(item => !educationLevel || item.educationLevel === educationLevel).map((item) => <option key={item.id} value={item.departmentId || item.id}>{item.name}</option>)}</select>
        <select value={classId} onChange={(event) => { setClassId(event.target.value); setStreamId(""); }} className="input">
          <option value="">All classes</option>
          {options.classes.filter((item) => (!educationLevel || normalizeEducationLevel(item.educationLevel) === normalizeEducationLevel(educationLevel)) && (!departmentId || students.some((student) => matchesAcademicOption(student.departmentId || student.department, departmentId, options.departments) && matchesAcademicOption(student.classId || student.className || student.class, item.classId || item.id || item.name, options.classes)))).map((item) => <option key={item.id} value={item.classId || item.id}>{item.name}</option>)}
        </select>
        <select value={streamId} onChange={(event) => setStreamId(event.target.value)} className="input"><option value="">All streams</option>{options.streams.filter((item) => !classId || matchesAcademicOption(item.classId || item.className, classId, options.classes)).map((item) => <option key={item.id} value={item.streamId || item.id}>{item.name}</option>)}</select>
        <select value={status} onChange={(event) => setStatus(event.target.value)} className="input">
          <option value="">All statuses</option>
          <option value="active">Active</option>
          <option value="inactive">Inactive</option>
          <option value="withdrawn">Withdrawn</option>
          <option value="archived">Archived</option>
        </select>
        {classId && <div className="flex gap-2 sm:col-span-3"><input value={graduationYear} onChange={(event) => setGraduationYear(event.target.value)} className="input" placeholder="Graduation year" /><button disabled={saving} onClick={() => void graduateClass()} className="btn-primary whitespace-nowrap">Graduate selected class</button></div>}
      </div>

      {error && <p className="rounded-lg border-2 border-red-300 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}

      <div className="student-directory-table table-container overflow-x-auto rounded-2xl border-[3px] border-blue-600 bg-white shadow-lg">
        <table className="min-w-[760px] border-separate border-spacing-0 text-left text-sm">
          <thead className="bg-slate-100 text-xs uppercase tracking-wide text-slate-600">
            <tr><th className="border-b border-slate-300 px-4 py-2.5">Student</th><th className="border-b border-slate-300 px-4 py-2.5">Placement</th><th className="border-b border-slate-300 px-4 py-2.5">Parent ID</th><th className="border-b border-slate-300 px-4 py-2.5">Status</th><th className="border-b border-slate-300 px-4 py-2.5 text-right">Actions</th></tr>
          </thead>
          <tbody className="divide-y divide-slate-200">
            {!loading && filteredStudents.map((student) => (
              <tr key={student.id} className="hover:bg-blue-50/50">
                <td className="border-b border-slate-300 bg-blue-50/40 px-4 py-2 align-top leading-4"><p className="font-medium text-slate-900">{student.displayName}</p><p className="text-xs text-slate-500">{student.studentId || student.id} | {student.email || "No email"}</p></td>
                <td className="border-b border-slate-300 bg-slate-50 px-4 py-2 align-top leading-4"><p className="font-medium">{student.department || student.departmentId || "-"}</p><p>{className(student)}</p><p className="text-xs text-slate-500">{streamName(student)}</p></td>
                <td className="border-b border-slate-300 bg-amber-50/40 px-4 py-2 align-top text-slate-600">{student.parentId || "-"}</td>
                <td className="border-b border-slate-300 bg-emerald-50/30 px-4 py-2 align-top"><span className={`rounded-full px-2 py-1 text-xs font-medium ${statusOf(student) === "active" ? "bg-green-50 text-green-700" : statusOf(student) === "withdrawn" ? "bg-amber-50 text-amber-700" : "bg-slate-100 text-slate-600"}`}>{statusOf(student)}</span></td>
                <td className="border-b border-slate-300 bg-white px-4 py-2 align-top"><div className="flex justify-end gap-1"><button title="Edit student" onClick={() => setEditing(student)} className="rounded-md p-1.5 text-primary hover:bg-primary"><Pencil size={16} /></button>{statusOf(student) === "active" && <button title="Mark student withdrawn" onClick={() => void archiveStudent(student)} className="rounded-md p-1.5 text-amber-600 hover:bg-amber-50"><UserMinus size={16} /></button>}{statusOf(student) === "withdrawn" && <span title="Withdrawn record retained for reporting" className="rounded-md p-1.5 text-slate-400"><Archive size={16} /></span>}</div></td>
              </tr>
            ))}
            {loading && <tr><td colSpan={5} className="px-4 py-10 text-center text-slate-500">Loading students...</td></tr>}
            {!loading && !filteredStudents.length && <tr><td colSpan={5} className="px-4 py-10 text-center text-slate-500"><Users className="mx-auto mb-2" size={20} />No students match the selected filters.</td></tr>}
          </tbody>
        </table>
      </div>

      {editing && (
        <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-slate-900/40 p-4 sm:p-6">
          <div className="my-auto flex max-h-[calc(100vh-2rem)] w-full max-w-2xl flex-col overflow-hidden rounded-xl border-[3px] border-blue-600 bg-white shadow-xl sm:max-h-[calc(100vh-3rem)]">
            <div className="flex shrink-0 items-center justify-between border-b-2 border-blue-200 px-5 py-4"><h2 className="font-semibold">Edit Student Profile</h2><button title="Close" onClick={() => setEditing(null)} className="rounded-md border border-slate-300 p-1 hover:bg-slate-100"><X size={18} /></button></div>
            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-5"><div className="grid gap-4 sm:grid-cols-2">
              <ProfilePhotoField value={editing.profilePhotoUrl || editing.photoUrl} storagePath={`students/${editing.id}/profile-photo`} onChange={(url) => setEditing({ ...editing, profilePhotoUrl: url, photoUrl: url })} />
              <Field label="Full name"><input value={editing.displayName || ""} onChange={(event) => setEditing({ ...editing, displayName: event.target.value })} className="w-full rounded-md border-2 border-slate-400 px-3 py-2" /></Field>
              <Field label="Parent ID"><input value={editing.parentId || ""} readOnly className="w-full rounded-md border-2 border-slate-400 bg-slate-50 px-3 py-2 text-slate-600" /></Field>
              <Field label="Department"><select value={editing.departmentId || editing.department || ""} onChange={(event) => setEditing({ ...editing, departmentId: event.target.value, department: options.departments.find((item) => (item.departmentId || item.id) === event.target.value)?.name || "" })} className="w-full rounded-md border-2 border-slate-400 px-3 py-2"><option value="">Unassigned</option>{options.departments.map((item) => <option key={item.id} value={item.departmentId || item.id}>{item.name}</option>)}</select></Field>
              <Field label="Class"><select value={editing.classId || editing.class || editing.className || ""} onChange={(event) => setEditing({ ...editing, classId: event.target.value, className: options.classes.find((item) => (item.classId || item.id) === event.target.value)?.name || "", streamId: "", stream: "" })} className="w-full rounded-md border-2 border-slate-400 px-3 py-2"><option value="">Unassigned</option>{options.classes.map((item) => <option key={item.id} value={item.classId || item.id}>{item.name}</option>)}</select></Field>
              <Field label="Stream"><select value={editing.streamId || editing.stream || ""} onChange={(event) => setEditing({ ...editing, streamId: event.target.value, stream: options.streams.find((item) => (item.streamId || item.id) === event.target.value)?.name || event.target.value })} className="w-full rounded-md border-2 border-slate-400 px-3 py-2"><option value="">Unassigned</option>{options.streams.filter((item) => !editing.classId || String(item.classId || "") === String(editing.classId) || String(item.className || "") === String(editing.className || "")).map((item) => <option key={item.id} value={item.streamId || item.id}>{item.name}</option>)}</select></Field>
              <Field label="Gender"><select value={editing.gender || ""} onChange={(event) => setEditing({ ...editing, gender: event.target.value })} className="w-full rounded-md border-2 border-slate-400 px-3 py-2"><option value="">Not specified</option><option value="female">Female</option><option value="male">Male</option></select></Field>
              <Field label="Status"><select value={statusOf(editing)} onChange={(event) => setEditing({ ...editing, status: event.target.value as StudentDirectoryRecord["status"] })} className="w-full rounded-md border-2 border-slate-400 px-3 py-2"><option value="active">Active</option><option value="inactive">Inactive</option><option value="withdrawn">Withdrawn</option><option value="archived">Archived</option></select></Field>
            </div></div>
            <div className="flex shrink-0 justify-end gap-2 border-t bg-white px-5 py-4"><button onClick={() => setEditing(null)} className="rounded-md border px-4 py-2 text-sm">Cancel</button><button disabled={saving} onClick={saveStudent} className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-white disabled:opacity-60">{saving ? "Saving..." : "Save Changes"}</button></div>
          </div>
        </div>
      )}
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return <label className="space-y-1 text-sm font-medium text-slate-700"><span>{label}</span>{children}</label>;
}
