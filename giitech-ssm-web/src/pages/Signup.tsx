import { useEffect, useState } from "react";
import { createUserWithEmailAndPassword, sendEmailVerification } from "firebase/auth";
import { fetchSignupOptions, submitSignupRequest, type SignupOptions, type SignupRole } from "../services/SignupRequestService";
import { auth } from "../firebaseConfig";

const emptyForm = { schoolCode: "", name: "", phone: "", email: "", password: "", students: "", department: "", classId: "", stream: "", subject: "", dateOfBirth: "", birthPlace: "" };
const roleLabels: Record<SignupRole, string> = { parent: "Parent / guardian", student: "Student", teacher: "Teacher", staff: "Non-teaching staff" };

export default function SignupPage() {
  const [role, setRole] = useState<SignupRole>("parent");
  const [form, setForm] = useState(emptyForm);
  const [options, setOptions] = useState<SignupOptions>({ departments: [], subjects: [], classes: [], streams: [] });
  const [optionsUnavailable, setOptionsUnavailable] = useState(false);
  const [loadingOptions, setLoadingOptions] = useState(false);
  const [message, setMessage] = useState(""); const [error, setError] = useState(""); const [saving, setSaving] = useState(false);

  useEffect(() => {
    const schoolCode = form.schoolCode.trim();
    setOptionsUnavailable(false);
    if (!schoolCode) {
      setOptions({ departments: [], subjects: [], classes: [], streams: [] });
      return;
    }
    const timer = window.setTimeout(() => {
      setLoadingOptions(true);
      void fetchSignupOptions(schoolCode)
        .then(value => { setOptions(value); setOptionsUnavailable(false); })
        .catch(() => { setOptions({ departments: [], subjects: [], classes: [], streams: [] }); setOptionsUnavailable(true); })
        .finally(() => setLoadingOptions(false));
    }, 450);
    return () => window.clearTimeout(timer);
  }, [form.schoolCode]);
  const set = (key: keyof typeof emptyForm, value: string) => setForm(current => ({ ...current, [key]: value }));
  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (form.password.length < 6) return setError("Password must be at least 6 characters.");
    if (role === "student" && (!form.dateOfBirth || !form.birthPlace.trim())) return setError("Date of birth and birth place are required for student accounts.");
    setSaving(true); setError(""); setMessage("");
    try {
      const credential = await createUserWithEmailAndPassword(auth, form.email.trim().toLowerCase(), form.password);
      await sendEmailVerification(credential.user);
      const extra = role === "parent" ? { studentIds: form.students.split(",").map(value => value.trim()).filter(Boolean) } : role === "student" ? { dateOfBirth: form.dateOfBirth, birthPlace: form.birthPlace.trim(), departmentId: form.department, classId: form.classId, streamId: form.stream } : role === "teacher" ? { departmentId: form.department, subject: form.subject } : { departmentId: form.department };
      await submitSignupRequest({ role, schoolCode: form.schoolCode.trim(), displayName: form.name.trim(), phone: form.phone.trim(), email: form.email.trim().toLowerCase(), extra });
      setForm(emptyForm); setMessage("Account created successfully. Check your inbox and click the verification link. An administrator will review your request after verification.");
    } catch (value) {
      const code = typeof value === "object" && value !== null && "code" in value ? String((value as { code?: unknown }).code) : "";
      const authMessage = code === "auth/email-already-in-use" ? "An account already exists with this email address." : code === "auth/invalid-email" ? "Enter a valid email address." : code === "auth/weak-password" ? "Choose a stronger password." : code === "auth/operation-not-allowed" ? "Email sign-up is not enabled in Firebase Authentication." : code === "auth/network-request-failed" ? "Unable to reach Firebase Authentication. Check your connection." : "";
      setError(authMessage || (value instanceof Error ? value.message : "Unable to create the signup request."));
    } finally { setSaving(false); }
  };
  const text = (key: keyof typeof emptyForm, placeholder: string, required = false) => <input className="input mt-1 border-slate-300 bg-white shadow-sm focus:border-primary focus:ring-2 focus:ring-blue-100" required={required} placeholder={placeholder} value={form[key]} onChange={event => set(key, event.target.value)} />;
  const select = (key: keyof typeof emptyForm, label: string, items: { id: string; name: string }[]) => <select className="input mt-1 border-slate-300 bg-white shadow-sm focus:border-primary focus:ring-2 focus:ring-blue-100" value={form[key]} onChange={event => set(key, event.target.value)}><option value="">{label}</option>{items.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</select>;
  const placementUnavailable = optionsUnavailable && (role === "student" || role === "teacher" || role === "staff");

  return <main className="flex min-h-screen items-center justify-center bg-slate-950 px-4 py-10"><form onSubmit={submit} className="w-full max-w-3xl rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl sm:p-8"><p className="eyebrow">ASTEM-SSM onboarding</p><h1 className="mt-2 text-3xl font-black text-dark">Request an account</h1><p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">Submit your details for school administrator review. Your email must be verified before the request can be approved.</p>{message && <p className="mt-5 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-700">{message}</p>}{error && <p className="mt-5 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</p>}{form.schoolCode.trim() && loadingOptions && <p className="mt-5 rounded-xl border border-blue-200 bg-blue-50 p-3 text-sm text-blue-800">Loading school options for {form.schoolCode.trim()}...</p>}{optionsUnavailable && <p className="mt-5 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">We could not load options for this school code. You can continue with the request, and the school administrator can complete placement later.</p>}<div className="mt-6 grid gap-4 sm:grid-cols-2"><label className="block text-sm font-semibold">School code{text("schoolCode", "Enter the school code, e.g. MSC001", true)}<span className="mt-1 block text-xs font-normal text-slate-500">Enter the code first so we can load the correct school fields.</span></label><label className="block text-sm font-semibold">Account type<select className="input mt-1 border-slate-300 bg-white shadow-sm focus:border-primary focus:ring-2 focus:ring-blue-100" value={role} onChange={event => setRole(event.target.value as SignupRole)}>{(Object.keys(roleLabels) as SignupRole[]).map(value => <option key={value} value={value}>{roleLabels[value]}</option>)}</select></label><label className="block text-sm font-semibold">Full name{text("name", "Full name", true)}</label><label className="block text-sm font-semibold">Phone{text("phone", "Phone number", role !== "student")}</label><label className="block text-sm font-semibold">Email{text("email", "Email address", true)}</label><label className="block text-sm font-semibold">Create password{text("password", "At least 6 characters", true)}</label>{role === "parent" && <label className="block text-sm font-semibold sm:col-span-2">Child/student IDs{text("students", "e.g. STU001, STU002", true)}<span className="mt-1 block text-xs font-normal text-slate-500">Separate multiple student IDs with commas.</span></label>}{role === "student" && <div className="grid gap-4 rounded-2xl border border-blue-100 bg-blue-50/50 p-4 sm:col-span-2 sm:grid-cols-2"><div className="sm:col-span-2"><p className="text-sm font-bold text-slate-800">Student records</p><p className="mt-1 text-xs text-slate-600">These details help the school match your account to its learner records.</p></div><label className="block text-sm font-semibold">Date of birth<input type="date" className="input mt-1 border-slate-300 bg-white shadow-sm focus:border-primary focus:ring-2 focus:ring-blue-100" required value={form.dateOfBirth} onChange={event => set("dateOfBirth", event.target.value)} /></label><label className="block text-sm font-semibold">Birth place{text("birthPlace", "Town, city, or country", true)}</label><label className="block text-sm font-semibold">Department{placementUnavailable ? text("department", "Department (optional)") : select("department", "Select department", options.departments)}</label><label className="block text-sm font-semibold">Class{placementUnavailable ? text("classId", "Class (optional)") : select("classId", "Select class", options.classes)}</label><label className="block text-sm font-semibold">Stream{placementUnavailable ? text("stream", "Stream (optional)") : select("stream", "Select stream", options.streams.filter(value => !form.classId || value.classId === form.classId))}</label></div>}{(role === "teacher" || role === "staff") && <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 sm:col-span-2"><p className="text-sm font-bold text-slate-800">{role === "staff" ? "Staff details" : "Teaching details"}</p><p className="mt-1 text-xs text-slate-600">Your school administrator will review and assign the appropriate access.</p><label className="mt-3 block text-sm font-semibold">Department{placementUnavailable ? text("department", "Department (optional)") : select("department", "Select department", options.departments)}</label>{role === "teacher" && <label className="mt-3 block text-sm font-semibold">Primary subject{placementUnavailable ? text("subject", "Primary subject (optional)") : select("subject", "Select subject", options.subjects)}</label>}</div>}<button disabled={saving || loadingOptions} className="btn-primary w-full py-3 sm:col-span-2">{saving ? "Creating account..." : "Create account and request approval"}</button></div></form></main>;
}
