import { useEffect, useMemo, useState } from "react";
import { Link2, Search, Unlink, Users, RefreshCw } from "lucide-react";
import { useAuth } from "../../contexts/AuthContext";
import { fetchStudentDirectory, type StudentDirectoryRecord } from "../../services/DirectoryService";
import {
  fetchParentDirectory,
  linkStudentToParent,
  unlinkStudentFromParent,
  type ParentDirectoryRecord,
} from "../../services/IdentityLinkService";
import { logActivity } from "../../utils/firestoreHelpers";
import { fetchClasses } from "../../services/ClassService";
import { fetchStreams } from "../../services/StreamService";
import { getDepartments } from "../../services/departmentService";

export default function IdentityLinksPage() {
  const { user } = useAuth();
  const [students, setStudents] = useState<StudentDirectoryRecord[]>([]);
  const [parents, setParents] = useState<ParentDirectoryRecord[]>([]);
  const [studentId, setStudentId] = useState("");
  const [parentId, setParentId] = useState("");
  const [studentSearch, setStudentSearch] = useState("");
  const [parentSearch, setParentSearch] = useState("");
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [departmentFilter, setDepartmentFilter] = useState("");
  const [classFilter, setClassFilter] = useState("");
  const [streamFilter, setStreamFilter] = useState("");
  const [saving, setSaving] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [message, setMessage] = useState("");
  const [academicDepartments, setAcademicDepartments] = useState<any[]>([]);
  const [academicClasses, setAcademicClasses] = useState<any[]>([]);
  const [academicStreams, setAcademicStreams] = useState<any[]>([]);

  const loadData = async () => {
    const [studentData, parentData, departmentData, classData, streamData] = await Promise.all([fetchStudentDirectory(), fetchParentDirectory(), getDepartments(), fetchClasses(), fetchStreams()]);
    setStudents(studentData);
    setParents(parentData);
    setAcademicDepartments(departmentData);
    setAcademicClasses(classData);
    setAcademicStreams(streamData);
  };

  const refresh = async () => {
    setRefreshing(true);
    setMessage("");
    try {
      await loadData();
      setMessage("Student and parent records refreshed.");
    } catch (error) {
      console.error(error);
      setMessage("Unable to refresh records.");
    } finally {
      setRefreshing(false);
    }
  };

  useEffect(() => {
    loadData().catch((error) => {
      console.error(error);
      setMessage("Unable to load identity links.");
    });
  }, []);

  const parentsById = useMemo(() => new Map(parents.map((parent) => [parent.parentId, parent])), [parents]);
  const isSynced = (student: StudentDirectoryRecord, parent?: ParentDirectoryRecord) =>
    !!parent && parent.studentIds.includes(student.studentId || student.id);
  const unresolvedStudents = students.filter((student) => {
    const parent = student.parentId ? parentsById.get(student.parentId) : undefined;
    return !isSynced(student, parent);
  });
  const unresolvedParents = parents.filter((parent) => !students.some((student) => student.parentId === parent.parentId));
  const academic = useMemo(() => {
    const departmentName = new Map(academicDepartments.map((item) => [String(item.departmentId || item.id), String(item.name || item.departmentId || item.id)]));
    const className = new Map(academicClasses.map((item) => [String(item.classId || item.id), String(item.name || item.classId || item.id)]));
    const streamName = new Map(academicStreams.map((item) => [String(item.streamId || item.id), String(item.name || item.streamId || item.id)]));
    return { departmentName, className, streamName };
  }, [academicDepartments, academicClasses, academicStreams]);
  const departments = useMemo(() => academicDepartments.map((item) => String(item.name || item.departmentId || item.id)).sort(), [academicDepartments]);
  const classes = useMemo(() => academicClasses.filter((item) => !departmentFilter || String(item.departmentId || item.department || "") === departmentFilter).map((item) => String(item.classId || item.id)).sort(), [academicClasses, departmentFilter]);
  const streams = useMemo(() => academicStreams.filter((item) => !classFilter || String(item.classId || "") === classFilter).map((item) => String(item.name || item.streamId || item.id)).sort(), [academicStreams, classFilter]);
  const filteredStudents = students.filter((student) => {
    const term = query.trim().toLowerCase();
    const parent = student.parentId ? parentsById.get(student.parentId) : undefined;
    const synced = isSynced(student, parent);
    const matchesStatus = statusFilter === "all" || (statusFilter === "linked" && synced) || (statusFilter === "review" && !synced);
    const studentDepartment = String(student.departmentId || student.department || "");
    const studentClass = String(student.classId || student.className || student.class || "");
    const studentStream = String(student.streamId || student.stream || "");
    const matchesDepartment = !departmentFilter || studentDepartment === departmentFilter || academic.departmentName.get(studentDepartment) === departmentFilter;
    const matchesClass = !classFilter || studentClass === classFilter || academic.className.get(studentClass) === classFilter;
    const matchesStream = !streamFilter || studentStream === streamFilter || academic.streamName.get(studentStream) === streamFilter;
    const haystack = `${student.displayName} ${student.studentId || student.id} ${student.classId || ""} ${parent?.displayName || ""} ${parent?.parentId || ""}`.toLowerCase();
    return matchesStatus && matchesDepartment && matchesClass && matchesStream && (!term || haystack.includes(term));
  });
  const selectedStudent = students.find((item) => (item.studentId || item.id) === studentId);
  const searchableStudents = useMemo(() => students.filter((item) => `${item.displayName} ${item.studentId || item.id}`.toLowerCase().includes(studentSearch.toLowerCase())).slice(0, 25), [students, studentSearch]);
  const searchableParents = useMemo(() => parents.filter((item) => `${item.displayName} ${item.parentId}`.toLowerCase().includes(parentSearch.toLowerCase())).slice(0, 25), [parents, parentSearch]);

  const link = async () => {
    const student = students.find((item) => (item.studentId || item.id) === studentId);
    const parent = parents.find((item) => item.parentId === parentId);
    if (!student || !parent) return;
    setSaving(true);
    try {
      await linkStudentToParent(student, parent, student.parentId ? parentsById.get(student.parentId) : undefined);
      await logActivity(user?.uid || "", "link_student_parent", { studentId, parentId });
      await loadData();
      setStudentId("");
      setParentId("");
      setStudentSearch("");
      setParentSearch("");
      setMessage("Student and parent profiles linked.");
    } catch (error) {
      console.error(error);
      setMessage("Unable to link the selected profiles.");
    } finally {
      setSaving(false);
    }
  };

  const unlink = async (student: StudentDirectoryRecord) => {
    const parent = student.parentId ? parentsById.get(student.parentId) : undefined;
    if (!parent || !window.confirm(`Remove the parent link for ${student.displayName}?`)) return;
    setSaving(true);
    try {
      await unlinkStudentFromParent(student, parent);
      await logActivity(user?.uid || "", "unlink_student_parent", { studentId: student.studentId, parentId: parent.parentId });
      await loadData();
      setMessage("Parent link removed.");
    } catch (error) {
      console.error(error);
      setMessage("Unable to remove the parent link.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="identity-links-layout flex flex-col gap-5 [&>section:nth-of-type(2)]:order-3 [&>section:nth-of-type(3)]:order-4 [&>section:nth-of-type(4)]:order-5 [&>section:nth-of-type(5)]:order-2">
      <header className="flex flex-col justify-between gap-4 md:flex-row md:items-end"><div><p className="eyebrow">Family access</p><h1 className="mt-1 text-3xl font-black text-slate-900">Parent-Student Links</h1><p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">Resolve family access by maintaining parent and student profiles together. Search relationships, review exceptions, and link records safely.</p></div><button type="button" onClick={() => void refresh()} disabled={refreshing} className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl border-2 border-slate-300 bg-white px-4 py-2.5 text-sm font-bold text-slate-700 hover:border-primary hover:bg-blue-50 hover:text-primary disabled:cursor-wait disabled:opacity-60"><RefreshCw size={16} className={refreshing ? "animate-spin" : ""} /> {refreshing ? "Refreshing..." : "Refresh"}</button></header>
      {message && <p className="border bg-white px-3 py-2 text-sm text-slate-700">{message}</p>}
      <section className="rounded-2xl border-2 border-slate-200 bg-white p-4 shadow-sm"><label className="relative block"><Search className="absolute left-3 top-3 text-slate-400" size={17} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search student, parent, ID, class, or stream" className="w-full rounded-xl border-2 border-slate-300 py-2.5 pl-10 pr-3 text-sm outline-none focus:border-primary" autoComplete="off" /></label><p className="mt-2 text-xs text-slate-500">Showing {filteredStudents.length} of {students.length} student records</p></section>
      {false && <>
      <section className="order-first rounded-2xl border-2 border-slate-200 bg-white p-4 shadow-sm"><div className="flex flex-col gap-3 lg:flex-row lg:items-center"><label className="relative flex-1"><Search className="absolute left-3 top-3 text-slate-400" size={17} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search student, parent, ID, class, or stream" className="w-full rounded-xl border-2 border-slate-300 py-2.5 pl-10 pr-3 text-sm outline-none focus:border-primary" autoComplete="off" /></label><select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)} className="rounded-xl border-2 border-slate-300 bg-white px-3 py-2.5 text-sm"><option value="all">All link statuses</option><option value="linked">Linked and synced</option><option value="review">Needs review</option></select></div><div className="mt-3 grid gap-3 md:grid-cols-3"><select value={departmentFilter} onChange={(event) => { setDepartmentFilter(event.target.value); setClassFilter(""); setStreamFilter(""); }} className="rounded-xl border-2 border-slate-300 bg-white px-3 py-2.5 text-sm"><option value="">All departments</option>{departments.map((item) => <option key={item} value={item}>{item}</option>)}</select><select value={classFilter} onChange={(event) => { setClassFilter(event.target.value); setStreamFilter(""); }} className="rounded-xl border-2 border-slate-300 bg-white px-3 py-2.5 text-sm"><option value="">All classes</option>{classes.map((item) => <option key={item} value={item}>{item}</option>)}</select><select value={streamFilter} onChange={(event) => setStreamFilter(event.target.value)} className="rounded-xl border-2 border-slate-300 bg-white px-3 py-2.5 text-sm"><option value="">All streams</option>{streams.map((item) => <option key={item} value={item}>{item}</option>)}</select></div><p className="mt-3 text-xs text-slate-500">Showing {filteredStudents.length} of {students.length} student records</p></section>
      </>}
      <section className="grid gap-3 rounded-2xl border-2 border-cyan-300 bg-white p-4 shadow-sm md:grid-cols-[1fr_1fr_auto]">
        <label className="block text-sm font-bold text-slate-700">Student<input list="student-link-options" value={studentSearch || selectedStudent?.displayName || ""} onChange={(event) => { const value = event.target.value; setStudentSearch(value); const match = students.find((item) => `${item.displayName} · ${item.studentId || item.id}` === value || (item.studentId || item.id) === value); setStudentId(match ? (match.studentId || match.id) : ""); }} placeholder="Search student name or ID" className="mt-1 w-full rounded-xl border-2 border-slate-300 px-3 py-2.5 font-normal" autoComplete="off" /><datalist id="student-link-options">{searchableStudents.map((item) => <option key={item.id} value={`${item.displayName} · ${item.studentId || item.id}`} />)}</datalist></label>
        <label className="block text-sm font-bold text-slate-700">Parent<input list="parent-link-options" value={parentSearch || parents.find((item) => item.parentId === parentId)?.displayName || ""} onChange={(event) => { const value = event.target.value; setParentSearch(value); const match = parents.find((item) => `${item.displayName} · ${item.parentId}` === value || item.parentId === value); setParentId(match?.parentId || ""); }} placeholder="Search parent name or ID" className="mt-1 w-full rounded-xl border-2 border-slate-300 px-3 py-2.5 font-normal" autoComplete="off" /><datalist id="parent-link-options">{searchableParents.map((item) => <option key={item.id} value={`${item.displayName} · ${item.parentId}`} />)}</datalist></label>
        <button type="button" disabled={!studentId || !parentId || saving} onClick={() => void link()} className="flex items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-bold text-white hover:bg-blue-800 disabled:opacity-50"><Link2 size={16} /> {selectedStudent?.parentId ? "Change link" : "Link profiles"}</button>
      </section>
      <section className="rounded-2xl border-2 border-slate-200 bg-white p-4 shadow-sm"><div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4"><select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)} className="rounded-xl border-2 border-slate-300 bg-white px-3 py-2.5 text-sm"><option value="all">All link statuses</option><option value="linked">Linked and synced</option><option value="review">Needs review</option></select><select value={departmentFilter} onChange={(event) => { setDepartmentFilter(event.target.value); setClassFilter(""); setStreamFilter(""); }} className="rounded-xl border-2 border-slate-300 bg-white px-3 py-2.5 text-sm"><option value="">All departments</option>{departments.map((item) => <option key={item} value={item}>{item}</option>)}</select><select value={classFilter} onChange={(event) => { setClassFilter(event.target.value); setStreamFilter(""); }} className="rounded-xl border-2 border-slate-300 bg-white px-3 py-2.5 text-sm"><option value="">All classes</option>{classes.map((item) => <option key={item} value={item}>{item}</option>)}</select><select value={streamFilter} onChange={(event) => setStreamFilter(event.target.value)} className="rounded-xl border-2 border-slate-300 bg-white px-3 py-2.5 text-sm"><option value="">All streams</option>{streams.map((item) => <option key={item} value={item}>{item}</option>)}</select></div></section>
      <section className="grid gap-4 md:grid-cols-2">
        <Summary title="Students Needing Review" value={unresolvedStudents.length} detail="No valid parent profile linked" />
        <Summary title="Parents Needing Review" value={unresolvedParents.length} detail="No students linked" />
      </section>
      <section className="order-2 overflow-x-auto rounded-2xl border-2 border-slate-300 bg-white shadow-sm">
        <table className="min-w-[720px] text-left text-sm"><thead className="bg-slate-100 text-xs uppercase text-slate-600"><tr><th className="border-b border-slate-300 px-4 py-3">Student</th><th className="border-b border-slate-300 px-4 py-3">Parent</th><th className="border-b border-slate-300 px-4 py-3">Link Status</th><th className="border-b border-slate-300 px-4 py-3 text-right">Action</th></tr></thead><tbody className="divide-y divide-slate-200">{filteredStudents.map((student) => { const parent = student.parentId ? parentsById.get(student.parentId) : undefined; const synced = isSynced(student, parent); return <tr key={student.id} className="hover:bg-cyan-50/40"><td className="border-b border-slate-200 bg-cyan-50/30 px-4 py-3"><p className="font-medium">{student.displayName}</p><p className="text-xs text-slate-500">{student.studentId || student.id}</p></td><td className="border-b border-slate-200 bg-white px-4 py-3">{parent ? <><p>{parent.displayName}</p><p className="text-xs text-slate-500">{parent.parentId}</p></> : <span className="text-slate-500">Unlinked</span>}</td><td className="border-b border-slate-200 bg-amber-50/30 px-4 py-3"><span className={`rounded-full px-2 py-1 text-xs font-medium ${synced ? "bg-green-50 text-green-700" : "bg-amber-50 text-amber-700"}`}>{synced ? "linked" : parent ? "needs sync" : "needs review"}</span></td><td className="border-b border-slate-200 bg-white px-4 py-3 text-right">{parent && <button title="Remove parent link" disabled={saving} onClick={() => unlink(student)} className="rounded-md p-2 text-red-600 hover:bg-red-50 disabled:opacity-50"><Unlink size={16} /></button>}</td></tr>; })}{!filteredStudents.length && <tr><td colSpan={4} className="px-4 py-10 text-center text-slate-500"><Users className="mx-auto mb-2" size={20} />No students found.</td></tr>}</tbody></table>
      </section>
    </div>
  );
}

function Summary({ title, value, detail }: { title: string; value: number; detail: string }) {
  return <div className="rounded-2xl border-2 border-slate-300 bg-white p-4 shadow-sm"><p className="text-xs uppercase text-slate-500">{title}</p><p className="mt-1 text-2xl font-bold text-slate-900">{value}</p><p className="mt-1 text-xs text-slate-500">{detail}</p></div>;
}
