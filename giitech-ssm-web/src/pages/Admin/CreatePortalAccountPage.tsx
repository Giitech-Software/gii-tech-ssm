import { useState } from "react";
import { ShieldCheck, UserPlus } from "lucide-react";
import { useAuth } from "../../contexts/AuthContext";

const roles = [
  { value: "admin", label: "Administrator", description: "Manage school operations and records." },
  { value: "teacher", label: "Teacher", description: "Access teaching, grading, and class workflows." },
  { value: "staff", label: "Non-teaching staff", description: "Access assigned operational workflows." },
  { value: "parent", label: "Parent / guardian", description: "Access linked student information." },
];

export default function CreatePortalAccountPage() {
  const { signup, role: currentRole } = useAuth();
  const [form, setForm] = useState({ id: "", name: "", password: "", role: "staff" });
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const availableRoles = currentRole === "superadmin" ? roles : roles;
  const selectedRole = availableRoles.find((item) => item.value === form.role) || availableRoles[0];

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setSaving(true); setMessage(""); setError("");
    try {
      const id = await signup(form.id.trim(), form.password, form.role, form.name.trim());
      setMessage(`Portal account ${id} was created successfully.`);
      setForm({ id: "", name: "", password: "", role: "staff" });
    } catch (value) {
      setError(value instanceof Error ? value.message : "Unable to create the portal account.");
    } finally { setSaving(false); }
  };

  return <div className="mx-auto w-full max-w-4xl space-y-5">
    <header><p className="eyebrow">People & identity</p><h1 className="mt-1 text-3xl font-black text-slate-900">Create User</h1><p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">Create a portal login and assign its access role. Use Create Student or Create Staff when you need to create a full profile with academic or employment details.</p></header>
    {message && <p className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">{message}</p>}
    {error && <p className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">{error}</p>}
    <form onSubmit={submit} className="rounded-2xl border-2 border-slate-200 bg-white p-5 shadow-sm sm:p-6">
      <div className="mb-5 flex items-start gap-3 rounded-xl bg-blue-50 p-4 text-sm text-blue-900"><ShieldCheck className="mt-0.5 shrink-0" size={19} /><p>This creates a login account through the secure account service. It does not create a student or staff directory profile.</p></div>
      <div className="grid gap-5 md:grid-cols-2">
        <label className="text-sm font-semibold text-slate-700">Display name<input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="input mt-1 w-full rounded-xl border-2 border-slate-300 px-3 py-2.5 font-normal" placeholder="Full name" /></label>
        <label className="text-sm font-semibold text-slate-700">User ID <span className="font-normal text-slate-500">(optional)</span><input value={form.id} onChange={(e) => setForm({ ...form, id: e.target.value })} className="input mt-1 w-full rounded-xl border-2 border-slate-300 px-3 py-2.5 font-normal" placeholder="Leave blank to auto-generate" /></label>
        <label className="text-sm font-semibold text-slate-700">Temporary password<input required minLength={6} type="password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} className="input mt-1 w-full rounded-xl border-2 border-slate-300 px-3 py-2.5 font-normal" placeholder="At least 6 characters" /></label>
        <label className="text-sm font-semibold text-slate-700">Access role<select value={availableRoles.some((item) => item.value === form.role) ? form.role : availableRoles[0]?.value} onChange={(e) => setForm({ ...form, role: e.target.value })} className="input mt-1 w-full rounded-xl border-2 border-slate-300 px-3 py-2.5 font-normal">{availableRoles.map((role) => <option key={role.value} value={role.value}>{role.label}</option>)}</select><span className="mt-1 block text-xs font-normal text-slate-500">{selectedRole?.description}</span></label>
      </div>
      <div className="mt-6 flex justify-end"><button type="submit" disabled={saving} className="inline-flex items-center gap-2 rounded-xl bg-primary px-5 py-2.5 text-sm font-bold text-white hover:bg-blue-800 disabled:cursor-wait disabled:opacity-60"><UserPlus size={17} />{saving ? "Creating account..." : "Create portal account"}</button></div>
    </form>
  </div>;
}
