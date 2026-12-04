import { useEffect, useMemo, useState } from "react";
import { Archive, Download, FileText, Pencil, Search, UserPlus, Users, X } from "lucide-react";
import { Link } from "react-router-dom";
import {
  fetchAcademicOptions,
  fetchStaffDirectory,
  updateStaffProfile,
  type AcademicOption,
  type StaffDirectoryRecord,
} from "../../services/DirectoryService";
import { useAuth } from "../../contexts/AuthContext";
import { logActivity } from "../../utils/firestoreHelpers";
import ProfilePhotoField from "../../components/ProfilePhotoField";
import { exportToCSV, exportToPDF } from "./reports/utils/reportExports";

const statusOf = (staff: StaffDirectoryRecord) => staff.status || "active";

export default function StaffDirectoryPage() {
  const { role, user } = useAuth();
  const [staff, setStaff] = useState<StaffDirectoryRecord[]>([]);
  const [departments, setDepartments] = useState<AcademicOption[]>([]);
  const [editing, setEditing] = useState<StaffDirectoryRecord | null>(null);
  const [query, setQuery] = useState("");
  const [departmentId, setDepartmentId] = useState("");
  const [status, setStatus] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const loadData = async () => {
    setLoading(true);
    setError("");
    try {
      const [records, options] = await Promise.all([fetchStaffDirectory(), fetchAcademicOptions()]);
      setStaff(records);
      setDepartments(options.departments);
    } catch (loadError) {
      console.error(loadError);
      setError("Unable to load the staff directory.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const filteredStaff = useMemo(() => {
    const term = query.trim().toLowerCase();
    const selectedDepartment = departments.find((item) => item.id === departmentId);
    const selectedDepartmentValues = new Set([departmentId.trim().toLowerCase(), selectedDepartment?.id?.trim().toLowerCase(), selectedDepartment?.name?.trim().toLowerCase()].filter(Boolean));
    return staff.filter((member) => {
      const memberDepartmentValues = [member.departmentId, member.department].filter(Boolean).map((value) => String(value).trim().toLowerCase());
      const matchesTerm = !term || member.displayName?.toLowerCase().includes(term) || member.teacherId?.toLowerCase().includes(term) || member.email?.toLowerCase().includes(term);
      const matchesDepartment = !departmentId || memberDepartmentValues.some((value) => selectedDepartmentValues.has(value));
      return matchesTerm && matchesDepartment && (!status || statusOf(member) === status);
    });
  }, [departmentId, departments, query, staff, status]);

  const saveStaff = async () => {
    if (!editing) return;
    setSaving(true);
    try {
      await updateStaffProfile(editing.id, editing);
      await logActivity(user?.uid || "", "update_staff_profile", { teacherId: editing.teacherId || editing.id });
      setEditing(null);
      await loadData();
    } catch (saveError) {
      console.error(saveError);
      setError("Unable to save the staff profile.");
    } finally {
      setSaving(false);
    }
  };

  const archiveStaff = async (member: StaffDirectoryRecord) => {
    if (!window.confirm(`Archive ${member.displayName}'s staff record?`)) return;
    await updateStaffProfile(member.id, { status: "archived", collectionName: member.collectionName });
    await logActivity(user?.uid || "", "archive_staff_profile", { teacherId: member.teacherId || member.id });
    await loadData();
  };

  const departmentName = (member: StaffDirectoryRecord) => {
    const id = member.departmentId || member.department;
    return departments.find((item) => item.id === id)?.name || id || "-";
  };

  const exportRows = filteredStaff.map((member) => ({
    Name: member.displayName || "",
    StaffID: member.teacherId || member.staffId || member.id,
    Email: member.email || "",
    Department: departmentName(member),
    Subject: member.subject || member.subjectId || "",
    Status: statusOf(member),
  }));

  return (
    <div className="staff-directory-page space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div><p className="eyebrow">Academic operations</p><h1 className="mt-1 text-3xl font-black tracking-tight text-dark">Staff directory</h1><p className="mt-1 text-sm text-slate-500">Maintain teaching staff profiles and assignments.</p></div>
        <div className="flex flex-wrap gap-2">
          <button disabled={!exportRows.length} onClick={() => exportToCSV(exportRows, "Staff_List")} className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-500 px-3.5 py-2.5 text-sm font-bold text-white shadow-sm transition hover:from-emerald-700 hover:to-teal-600 disabled:cursor-not-allowed disabled:opacity-50"><Download size={16} /> CSV</button>
          <button disabled={!exportRows.length} onClick={() => exportToPDF(exportRows, "Staff_List")} className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-blue-700 to-indigo-500 px-3.5 py-2.5 text-sm font-bold text-white shadow-sm transition hover:from-blue-800 hover:to-indigo-600 disabled:cursor-not-allowed disabled:opacity-50"><FileText size={16} /> PDF</button>
          {(role === "superadmin" || role === "admin") && <Link to={role === "admin" ? "/admin/create-staff" : "/superadmin/create-user"} className="btn-primary"><UserPlus size={17} /> Add Staff</Link>}
        </div>
      </div>
      <div className="staff-directory-filters grid gap-3 rounded-2xl border-[3px] border-violet-600 bg-violet-50/30 p-4 shadow-lg md:grid-cols-3">
        <label className="relative"><Search className="absolute left-3 top-3 text-slate-400" size={17} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search name, ID, or email" className="input pl-9" /></label>
        <select value={departmentId} onChange={(event) => setDepartmentId(event.target.value)} className="rounded-md border px-3 py-2 text-sm"><option value="">All departments</option>{departments.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select>
        <select value={status} onChange={(event) => setStatus(event.target.value)} className="rounded-md border px-3 py-2 text-sm"><option value="">All statuses</option><option value="active">Active</option><option value="inactive">Inactive</option><option value="archived">Archived</option></select>
      </div>
      {error && <p className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
      <div className="staff-directory-table table-container overflow-x-auto rounded-2xl border-[3px] border-violet-600 bg-white shadow-lg">
        <table className="min-w-full border-separate border-spacing-0 text-left text-sm"><thead className="bg-slate-100 text-xs uppercase tracking-wide text-slate-600"><tr><th className="border-b border-slate-300 px-4 py-2.5">Staff Member</th><th className="border-b border-slate-300 px-4 py-2.5">Department</th><th className="border-b border-slate-300 px-4 py-2.5">Subject</th><th className="border-b border-slate-300 px-4 py-2.5">Status</th><th className="border-b border-slate-300 px-4 py-2.5 text-right">Actions</th></tr></thead>
          <tbody className="divide-y divide-slate-200">
            {!loading && filteredStaff.map((member) => <tr key={member.id} className="hover:bg-blue-50/50"><td className="border-b border-slate-300 bg-blue-50/40 px-4 py-2 align-top leading-4"><p className="font-medium text-slate-900">{member.displayName}</p><p className="text-xs text-slate-500">{member.teacherId || member.id} | {member.email || "No email"}</p></td><td className="border-b border-slate-300 bg-slate-50 px-4 py-2 align-top">{departmentName(member)}</td><td className="border-b border-slate-300 bg-violet-50/30 px-4 py-2 align-top text-slate-600">{member.subject || member.subjectId || "-"}</td><td className="border-b border-slate-300 bg-emerald-50/30 px-4 py-2 align-top"><span className={`rounded-full px-2 py-1 text-xs font-medium ${statusOf(member) === "active" ? "bg-green-50 text-green-700" : "bg-slate-100 text-slate-600"}`}>{statusOf(member)}</span></td><td className="border-b border-slate-300 bg-white px-4 py-2 align-top"><div className="flex justify-end gap-1"><button title="Edit staff member" onClick={() => setEditing(member)} className="rounded-md p-1.5 text-primary hover:bg-primary"><Pencil size={16} /></button>{statusOf(member) !== "archived" && <button title="Archive staff member" onClick={() => archiveStaff(member)} className="rounded-md p-1.5 text-red-600 hover:bg-red-50"><Archive size={16} /></button>}</div></td></tr>)}
            {loading && <tr><td colSpan={5} className="px-4 py-10 text-center text-slate-500">Loading staff...</td></tr>}
            {!loading && !filteredStaff.length && <tr><td colSpan={5} className="px-4 py-10 text-center text-slate-500"><Users className="mx-auto mb-2" size={20} />No staff members match the selected filters.</td></tr>}
          </tbody>
        </table>
      </div>
      {editing && <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-slate-900/40 p-2 sm:p-6"><div className="my-auto flex h-[calc(100dvh-1rem)] max-h-[calc(100dvh-1rem)] w-full max-w-2xl flex-col overflow-hidden bg-white shadow-xl sm:h-auto sm:max-h-[calc(100vh-3rem)]"><div className="flex shrink-0 items-center justify-between border-b px-5 py-4"><h2 className="font-semibold">Edit Staff Profile</h2><button title="Close" onClick={() => setEditing(null)} className="rounded-md p-1 hover:bg-slate-100"><X size={18} /></button></div><div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-5"><div className="grid gap-4 sm:grid-cols-2">
        <ProfilePhotoField value={editing.profilePhotoUrl || editing.photoUrl} storagePath={`staff/${editing.id}/profile-photo`} onChange={(url) => setEditing({ ...editing, profilePhotoUrl: url, photoUrl: url })} />
        <Field label="Full name"><input value={editing.displayName || ""} onChange={(event) => setEditing({ ...editing, displayName: event.target.value })} className="w-full rounded-md border px-3 py-2" /></Field>
        <Field label="Phone"><input value={editing.phone || ""} onChange={(event) => setEditing({ ...editing, phone: event.target.value })} className="w-full rounded-md border px-3 py-2" /></Field>
        <Field label="SSNIT number"><input value={editing.ssnitNumber || ""} onChange={(event) => setEditing({ ...editing, ssnitNumber: event.target.value })} placeholder="e.g. C000000000000" className="w-full rounded-md border px-3 py-2" /></Field>
        <Field label="Department"><select value={editing.departmentId || editing.department || ""} onChange={(event) => setEditing({ ...editing, departmentId: event.target.value, department: event.target.value })} className="w-full rounded-md border px-3 py-2"><option value="">Unassigned</option>{departments.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></Field>
        <Field label="Subject"><input value={editing.subject || ""} onChange={(event) => setEditing({ ...editing, subject: event.target.value })} className="w-full rounded-md border px-3 py-2" /></Field>
        <Field label="Status"><select value={statusOf(editing)} onChange={(event) => setEditing({ ...editing, status: event.target.value as StaffDirectoryRecord["status"] })} className="w-full rounded-md border px-3 py-2"><option value="active">Active</option><option value="inactive">Inactive</option><option value="archived">Archived</option></select></Field>
        <label className="flex items-center gap-3 rounded-lg border border-primary/20 bg-blue-50 p-3 text-sm font-semibold text-slate-700 sm:col-span-2"><input type="checkbox" checked={editing.attendanceEnabled !== false} onChange={(event) => setEditing({ ...editing, attendanceEnabled: event.target.checked })} className="h-4 w-4 accent-primary" /><span><span className="block">Allow staff attendance check-in/out</span><span className="mt-1 block text-xs font-normal text-slate-500">Controls access to personal attendance capture and verification.</span></span></label>
        <label className="flex items-center gap-3 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm font-semibold text-slate-700 sm:col-span-2"><input type="checkbox" checked={editing.attendanceRecorderEnabled === true} onChange={(event) => setEditing({ ...editing, attendanceRecorderEnabled: event.target.checked })} className="h-4 w-4 accent-primary" /><span><span className="block">Can record attendance for other staff</span><span className="mt-1 block text-xs font-normal text-slate-600">Allows this authorized user to check staff in or out from their device when an administrator is unavailable.</span></span></label>
      </div></div><div className="sticky bottom-0 z-10 flex shrink-0 justify-end gap-2 border-t bg-white px-5 py-4 pb-[calc(1rem+env(safe-area-inset-bottom))]"><button onClick={() => setEditing(null)} className="rounded-md border px-4 py-2 text-sm">Cancel</button><button disabled={saving} onClick={saveStaff} className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-white disabled:opacity-60">{saving ? "Saving..." : "Save Changes"}</button></div></div></div>}
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return <label className="space-y-1 text-sm font-medium text-slate-700"><span>{label}</span>{children}</label>;
}
