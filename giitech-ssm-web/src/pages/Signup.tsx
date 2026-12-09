import { useEffect, useState } from "react";
import { createUserWithEmailAndPassword, sendEmailVerification } from "firebase/auth";
import { fetchSignupOptions, submitSignupRequest, type SignupOptions, type SignupRole } from "../services/SignupRequestService";
import { auth } from "../firebaseConfig";
import { useAuth } from "../contexts/AuthContext";

const emptyForm = { schoolCode: "", name: "", phone: "", email: "", password: "", students: "", department: "", classId: "", stream: "", subject: "", dateOfBirth: "", birthPlace: "", gender: "" };
const roleLabels: Record<SignupRole, string> = { parent: "Parent / guardian", student: "Student", teacher: "Teacher", staff: "Non-teaching staff" };

export default function SignupPage({ initialRole }: { initialRole?: SignupRole } = {}) {
  const { signup, tenantCode } = useAuth();
  const bulkStudentMode = initialRole === "student";
  const [role, setRole] = useState<SignupRole>(initialRole || "parent");
  const [form, setForm] = useState(emptyForm);
  const [bulkNames, setBulkNames] = useState("");
  const [bulkResults, setBulkResults] = useState<{ name: string; id: string; password: string }[]>([]);
  const [bulkSaving, setBulkSaving] = useState(false);
  const [options, setOptions] = useState<SignupOptions>({ departments: [], subjects: [], classes: [], streams: [] });
  const [optionsUnavailable, setOptionsUnavailable] = useState(false);
  const [loadingOptions, setLoadingOptions] = useState(false);
  const [message, setMessage] = useState(""); const [error, setError] = useState(""); const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (bulkStudentMode && tenantCode) setForm(current => ({ ...current, schoolCode: tenantCode }));
  }, [bulkStudentMode, tenantCode]);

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
      try {
        await sendEmailVerification(credential.user, {
          url: `${window.location.origin}/login?verified=1`,
          handleCodeInApp: false,
        });
      } catch (verificationError) {
        const verificationCode = typeof verificationError === "object" && verificationError !== null && "code" in verificationError
          ? String((verificationError as { code?: unknown }).code)
          : "";
        if (verificationCode !== "auth/unauthorized-continue-uri") throw verificationError;
        await sendEmailVerification(credential.user);
      }
      const extra = role === "parent" ? { studentIds: form.students.split(",").map(value => value.trim()).filter(Boolean) } : role === "student" ? { dateOfBirth: form.dateOfBirth, birthPlace: form.birthPlace.trim(), departmentId: form.department, classId: form.classId, streamId: form.stream, gender: form.gender } : role === "teacher" ? { departmentId: form.department, subject: form.subject } : { departmentId: form.department, gender: form.gender };
      await submitSignupRequest({ role, schoolCode: form.schoolCode.trim(), displayName: form.name.trim(), phone: form.phone.trim(), email: form.email.trim().toLowerCase(), extra });
      setForm(emptyForm); setMessage("Account created successfully. Check your inbox and click the verification link. An administrator will review your request after verification.");
    } catch (value) {
      const code = typeof value === "object" && value !== null && "code" in value ? String((value as { code?: unknown }).code) : "";
      const authMessage = code === "auth/email-already-in-use" ? "An account already exists with this email address." : code === "auth/invalid-email" ? "Enter a valid email address." : code === "auth/weak-password" ? "Choose a stronger password." : code === "auth/operation-not-allowed" ? "Email sign-up is not enabled in Firebase Authentication." : code === "auth/network-request-failed" ? "Unable to reach Firebase Authentication. Check your connection." : "";
      setError(authMessage || (value instanceof Error ? value.message : "Unable to create the signup request."));
    } finally { setSaving(false); }
  };
  const fieldClass = "input mt-1 w-full rounded-xl border-[3px] border-slate-500 bg-white px-3 py-2.5 text-sm font-normal shadow-sm outline-none transition placeholder:font-normal placeholder:text-slate-400 focus:border-primary focus:ring-4 focus:ring-blue-100";
  const labelClass = "block text-sm font-semibold text-slate-700";
  const text = (key: keyof typeof emptyForm, placeholder: string, required = false) => <input className={fieldClass} required={required} placeholder={placeholder} value={form[key]} onChange={event => set(key, event.target.value)} />;
  const select = (key: keyof typeof emptyForm, label: string, items: { id: string; name: string }[]) => <select className={fieldClass} value={form[key]} onChange={event => set(key, event.target.value)}><option value="">{label}</option>{items.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</select>;
  const departmentClasses = options.classes.filter(item => !form.department || item.departmentId === form.department || item.department === form.department);
  const classStreams = options.streams.filter(item => !form.classId || item.classId === form.classId);
  const setDepartment = (value: string) => setForm(current => ({ ...current, department: value, classId: "", stream: "" }));
  const setClass = (value: string) => setForm(current => ({ ...current, classId: value, stream: "" }));
  const placementUnavailable = optionsUnavailable && (role === "student" || role === "teacher" || role === "staff");

  const importStudents = async (event: React.FormEvent) => {
    event.preventDefault();
    const names = bulkNames.split(/\r?\n/).map(value => value.replace(/^\s*\d+[.)-]\s*/, "").trim()).filter(Boolean);
    if (!names.length) return setError("Paste at least one student name, one per line.");
    if (names.length > 100) return setError("Import up to 100 students at a time.");
    setBulkSaving(true); setError(""); setMessage(""); setBulkResults([]);
    const results: { name: string; id: string; password: string }[] = [];
    try {
      for (const name of names) {
        const password = "Welcome123";
        const id = await signup("", password, "student", name, { departmentId: form.department, classId: form.classId, streamId: form.stream });
        results.push({ name, id, password });
        setBulkResults([...results]);
      }
      setBulkNames(""); setMessage(`${results.length} student account${results.length === 1 ? "" : "s"} created. Save or print the credentials below.`);
    } catch (value) {
      setError(value instanceof Error ? `${results.length} created before the import stopped: ${value.message}` : "Unable to complete the student import.");
    } finally { setBulkSaving(false); }
  };

  if (bulkStudentMode) return <main className="mx-auto min-h-screen max-w-5xl bg-slate-100 px-4 py-8 sm:px-6"><form onSubmit={importStudents} className="rounded-2xl border-[4px] border-blue-600 bg-white p-6 shadow-xl sm:p-9"><p className="eyebrow">School administration</p><h1 className="mt-2 text-3xl font-black text-dark">Import students in bulk</h1><p className="mt-3 text-sm leading-6 text-slate-600">Paste one name per line. Numbered lists are supported. Each student receives a generated school ID and temporary password.</p>{message && <p className="mt-4 rounded-xl bg-emerald-50 p-4 text-sm text-emerald-700">{message}</p>}{error && <p className="mt-4 rounded-xl bg-red-50 p-4 text-sm text-red-700">{error}</p>}<div className="mt-6 grid gap-4 md:grid-cols-2"><label className="text-sm font-semibold text-slate-700">School code<input value={form.schoolCode} readOnly className="input mt-1 w-full rounded-xl border-[3px] border-slate-300 bg-slate-50 px-3 py-2.5" /></label><label className="text-sm font-semibold text-slate-700">Department<select value={form.department} onChange={event => set("department", event.target.value)} className="input mt-1 w-full rounded-xl border-[3px] border-slate-500 bg-white px-3 py-2.5"><option value="">No department assignment</option>{options.departments.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label><label className="text-sm font-semibold text-slate-700">Class<select value={form.classId} onChange={event => { set("classId", event.target.value); set("stream", ""); }} className="input mt-1 w-full rounded-xl border-[3px] border-slate-500 bg-white px-3 py-2.5"><option value="">No class assignment</option>{options.classes.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label><label className="text-sm font-semibold text-slate-700">Stream<select value={form.stream} onChange={event => set("stream", event.target.value)} disabled={!form.classId} className="input mt-1 w-full rounded-xl border-[3px] border-slate-500 bg-white px-3 py-2.5 disabled:bg-slate-100"><option value="">No stream assignment</option>{options.streams.filter(item => item.classId === form.classId).map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</select><span className="mt-1 block text-xs font-normal text-slate-500">Select a class first to see its streams.</span></label></div><label className="mt-5 block text-sm font-semibold text-slate-700">Student names<textarea required rows={12} value={bulkNames} onChange={event => setBulkNames(event.target.value)} placeholder={'1. Kwame Osei-Bonsu\n2. Abena Serwaa Mensah\n3. Nii Lantey Vanderpuye'} className="mt-1 w-full rounded-xl border-[3px] border-slate-500 px-3 py-3 font-normal outline-none focus:border-primary" /><span className="mt-1 block text-xs font-normal text-slate-500">{bulkNames.split(/\r?\n/).filter(value => value.trim()).length} names detected · maximum 100 per import</span></label><button disabled={bulkSaving || loadingOptions} className="mt-5 w-full rounded-xl bg-primary px-4 py-3 font-bold text-white disabled:opacity-50">{bulkSaving ? "Creating student accounts..." : "Create student accounts"}</button>{bulkResults.length > 0 && <section className="mt-8 overflow-hidden rounded-xl border border-slate-200"><div className="border-b bg-slate-50 px-4 py-3 font-bold">Generated credentials</div><div className="overflow-x-auto"><table className="min-w-full text-left text-sm"><thead className="border-b bg-slate-50 text-xs uppercase text-slate-500"><tr><th className="px-4 py-2">Name</th><th className="px-4 py-2">Student ID</th><th className="px-4 py-2">Temporary password</th></tr></thead><tbody>{bulkResults.map(row => <tr key={row.id} className="border-b last:border-0"><td className="px-4 py-2">{row.name}</td><td className="px-4 py-2 font-semibold">{row.id}</td><td className="px-4 py-2 font-mono">{row.password}</td></tr>)}</tbody></table></div></section>}</form></main>;

  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden bg-slate-100 px-4 py-8 sm:px-6 sm:py-12">
      <div className="pointer-events-none absolute -left-24 -top-24 h-80 w-80 rounded-full bg-blue-100/40" />
      <div className="pointer-events-none absolute -bottom-32 -right-24 h-96 w-96 rounded-full bg-indigo-100/30" />
      <form onSubmit={submit} className="relative w-full max-w-3xl overflow-hidden rounded-2xl border-[4px] border-blue-600 bg-white shadow-[0_0_0_5px_rgba(37,99,235,0.16),0_20px_55px_rgba(15,23,42,0.18)] sm:rounded-3xl">
        <div className="border-b-[3px] border-cyan-500 bg-gradient-to-r from-white via-white to-blue-50/70 px-6 py-7 sm:px-9">
          <p className="eyebrow">ASTEM-SSM onboarding</p>
          <h1 className="mt-2 text-3xl font-black text-dark">Request an account</h1>
          <p className="mt-4 max-w-2xl border-l-4 border-amber-500 bg-amber-50 px-4 py-3 text-sm font-semibold leading-6 text-amber-950 shadow-sm">Submit your details for school administrator review. Your email must be verified before the request can be approved.</p>
        </div>
        <div className="space-y-6 px-6 py-6 sm:px-9 sm:py-8">
          {message && <p className="rounded-xl border-2 border-emerald-400 bg-emerald-50 p-3 text-sm text-emerald-700">{message}</p>}
          {error && <p className="rounded-xl border-2 border-red-300 bg-red-50 p-3 text-sm text-red-700">{error}</p>}
          {form.schoolCode.trim() && loadingOptions && <p className="rounded-xl border-2 border-blue-300 bg-blue-50 p-3 text-sm text-blue-800">Loading school options for {form.schoolCode.trim()}...</p>}
          {optionsUnavailable && <p className="rounded-xl border-2 border-amber-300 bg-amber-50 p-3 text-sm text-amber-800">We could not load options for this school code. You can continue with the request, and the school administrator can complete placement later.</p>}
          <section className="rounded-2xl border-[3px] border-blue-600 bg-blue-50/40 p-4 shadow-lg sm:p-5">
            <div className="mb-4 border-b-2 border-blue-200 pb-3"><p className="eyebrow text-blue-700">Registration profile</p><h2 className="mt-1 text-base font-bold text-slate-900">Account details</h2><p className="mt-1 text-xs text-slate-500">Provide the information used to identify and review this account.</p></div>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className={labelClass}>School code{text("schoolCode", "Enter the school code, e.g. MSC001", true)}<span className="mt-1 block text-xs font-normal text-slate-500">Enter the code first so we can load the correct school fields.</span></label>
              <label className={labelClass}>Account type<select className={fieldClass} value={role} onChange={event => setRole(event.target.value as SignupRole)}>{(Object.keys(roleLabels) as SignupRole[]).map(value => <option key={value} value={value}>{roleLabels[value]}</option>)}</select></label>
              <label className={labelClass}>Full name{text("name", "Full name", true)}</label><label className={labelClass}>Phone{text("phone", "Phone number", role !== "student")}</label>
              <label className={labelClass}>Email{text("email", "Email address", true)}</label><label className={labelClass}>Create password{text("password", "At least 6 characters", true)}</label>
              {role === "parent" && <label className={`${labelClass} sm:col-span-2`}>Child/student IDs{text("students", "e.g. STU001, STU002", true)}<span className="mt-1 block text-xs font-normal text-slate-500">Separate multiple student IDs with commas.</span></label>}
            </div>
          </section>
          {role === "student" && <section className="grid gap-4 rounded-2xl border-[3px] border-blue-600 bg-blue-50/60 p-4 shadow-md sm:grid-cols-2 sm:p-5"><div className="sm:col-span-2"><p className="eyebrow text-blue-700">Learner placement</p><p className="mt-1 text-sm font-bold text-slate-800">Student records</p><p className="mt-1 text-xs text-slate-600">Choose placement in order: Department, Class, then Stream.</p></div><label className={labelClass}>Sex<select className={fieldClass} required value={form.gender} onChange={event => set("gender", event.target.value)}><option value="">Select sex</option><option value="male">Male</option><option value="female">Female</option></select></label><label className={labelClass}>Date of birth<input type="date" className={fieldClass} required value={form.dateOfBirth} onChange={event => set("dateOfBirth", event.target.value)} /></label><label className={labelClass}>Birth place{text("birthPlace", "Town, city, or country", true)}</label><label className={labelClass}>Department{placementUnavailable ? text("department", "Department (optional)") : <select className={fieldClass} value={form.department} onChange={event => setDepartment(event.target.value)}><option value="">Select department</option>{options.departments.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</select>}</label><label className={labelClass}>Class{placementUnavailable ? text("classId", "Class (optional)") : <select className={fieldClass} value={form.classId} onChange={event => setClass(event.target.value)} disabled={!form.department}><option value="">Select class</option>{departmentClasses.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</select>}</label><label className={labelClass}>Stream{placementUnavailable ? text("stream", "Stream (optional)") : <select className={fieldClass} value={form.stream} onChange={event => set("stream", event.target.value)} disabled={!form.classId}><option value="">Select stream</option>{classStreams.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</select>}</label></section>}
          {(role === "teacher" || role === "staff") && <section className="rounded-2xl border-[3px] border-blue-600 bg-blue-50/40 p-4 shadow-lg sm:p-5"><p className="eyebrow text-blue-700">Access assignment</p><p className="mt-1 text-sm font-bold text-slate-800">{role === "staff" ? "Staff details" : "Teaching details"}</p><p className="mt-1 text-xs text-slate-600">Your school administrator will review and assign the appropriate access.</p>{role === "staff" && <label className={labelClass + " mt-4"}>Sex<select className={fieldClass} required value={form.gender} onChange={event => set("gender", event.target.value)}><option value="">Select sex</option><option value="male">Male</option><option value="female">Female</option></select></label>}<label className={labelClass + " mt-4"}>Department{placementUnavailable ? text("department", "Department (optional)") : select("department", "Select department", options.departments)}</label>{role === "teacher" && <label className={labelClass + " mt-4"}>Primary subject{placementUnavailable ? text("subject", "Primary subject (optional)") : select("subject", "Select subject", options.subjects)}</label>}</section>}
          <div className="border-t-2 border-slate-300 pt-5"><button disabled={saving || loadingOptions} className="btn-primary w-full rounded-xl border-2 border-primary py-3 shadow-sm transition hover:shadow-md">{saving ? "Creating account..." : "Create account and request approval"}</button><p className="mt-3 text-center text-xs text-slate-500">By continuing, you agree that the school may review these details for account approval.</p></div>
        </div>
      </form>
    </main>
  );
}
