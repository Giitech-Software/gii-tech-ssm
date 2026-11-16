import { useEffect, useState } from "react";
import { CheckCircle2, UserCheck } from "lucide-react";
import { useAuth } from "../contexts/AuthContext";
import { fetchStaffDirectory, type StaffDirectoryRecord } from "../services/DirectoryService";
import { recordStaffAttendanceOnBehalf } from "../services/StaffAttendanceService";

export default function AdminStaffAttendanceCapture({ onSaved }: { onSaved: () => void }) {
  const { user } = useAuth();
  const [staff, setStaff] = useState<StaffDirectoryRecord[]>([]);
  const [selected, setSelected] = useState("");
  const [action, setAction] = useState<"check-in" | "check-out">("check-in");
  const [note, setNote] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  useEffect(() => { void fetchStaffDirectory().then(records => setStaff(records.filter(item => item.status !== "archived"))).catch(value => setError(value instanceof Error ? value.message : "Unable to load staff.")); }, []);
  const save = async () => { if (!user || !selected) { setError("Select a staff member first."); return; } setSaving(true); setError(""); setMessage(""); try { await recordStaffAttendanceOnBehalf(selected, action, note, user.uid); const name = staff.find(item => item.id === selected)?.displayName || selected; setMessage(`${name} ${action === "check-in" ? "checked in" : "checked out"} successfully.`); setNote(""); onSaved(); } catch (value) { setError(value instanceof Error ? value.message : "Unable to record attendance."); } finally { setSaving(false); } };
  return <section className="surface border-primary/20 p-5"><div className="flex items-start gap-3"><UserCheck className="mt-1 text-primary" size={21} /><div><h2 className="font-black text-dark">Staff attendance capture</h2><p className="mt-1 text-sm text-slate-500">Record check-in or check-out for a staff member.</p></div></div>{message && <p className="mt-4 flex items-center gap-2 rounded-lg bg-emerald-50 p-3 text-sm font-semibold text-emerald-700"><CheckCircle2 size={16} />{message}</p>}{error && <p className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}<div className="mt-4 grid gap-3 md:grid-cols-[1fr_180px_auto]"><select value={selected} onChange={event => setSelected(event.target.value)} className="rounded-lg border border-slate-300 px-3 py-2.5"><option value="">Select staff member</option>{staff.map(item => <option key={item.id} value={item.id}>{item.displayName} · {item.teacherId || item.staffId || item.id}</option>)}</select><select value={action} onChange={event => setAction(event.target.value as "check-in" | "check-out")} className="rounded-lg border border-slate-300 px-3 py-2.5"><option value="check-in">Check in</option><option value="check-out">Check out</option></select><button disabled={saving || !selected} onClick={() => void save()} className="rounded-lg bg-primary px-4 py-2.5 text-sm font-bold text-white disabled:opacity-50">{saving ? "Recording..." : "Record attendance"}</button></div><textarea value={note} onChange={event => setNote(event.target.value)} rows={2} placeholder="Optional note" className="mt-3 w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm" /></section>;
}
