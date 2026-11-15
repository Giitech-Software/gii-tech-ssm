import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, ClipboardList } from "lucide-react";
import { useAuth } from "../../contexts/AuthContext";
import { getStaffAttendance, getStaffIdentity } from "../../services/StaffAttendanceService";

export default function StaffAttendanceInspectionPage() {
  const { user } = useAuth();
  const [records, setRecords] = useState<any[]>([]); const [error, setError] = useState("");
  useEffect(() => { if (!user) return; void getStaffIdentity(user.uid).then(identity => getStaffAttendance(identity.staffId)).then(setRecords).catch(cause => setError(cause instanceof Error ? cause.message : "Unable to load attendance details.")); }, [user]);
  return <main className="mx-auto max-w-3xl space-y-6"><header><Link to="/staff/attendance" className="inline-flex items-center gap-2 text-sm font-bold text-primary"><ArrowLeft size={16} /> Back to attendance</Link><p className="eyebrow mt-6">Staff operations</p><h1 className="mt-1 text-3xl font-black text-dark">Attendance inspection</h1><p className="mt-2 text-sm text-slate-500">Review your recorded attendance, verification method, and movement history.</p></header><section className="surface overflow-hidden"><div className="flex items-center gap-3 border-b border-slate-100 p-5"><ClipboardList className="text-primary" /><h2 className="font-black text-dark">Attendance details</h2></div>{error && <p className="m-5 rounded-xl bg-red-50 p-4 text-sm text-red-700">{error}</p>}{!error && !records.length && <p className="p-6 text-sm text-slate-500">No attendance records found.</p>}{records.map(record => <div key={record.id} className="grid gap-2 border-b border-slate-100 p-5 sm:grid-cols-4"><span className="font-bold">{record.date}</span><span className="capitalize text-emerald-700">{record.status || "pending"}</span><span className="text-sm text-slate-500">{record.verificationMethod || "manual"}</span><span className="text-sm text-slate-500">{record.checkInAt ? `In ${record.checkInAt}` : "No check-in"}</span></div>)}</section></main>;
}
