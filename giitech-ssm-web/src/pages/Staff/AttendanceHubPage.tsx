import { Link } from "react-router-dom";
import { Camera, ClipboardList, Fingerprint, QrCode, UserCheck } from "lucide-react";

const options = [
  { to: "/staff/id-attendance", title: "Staff ID", detail: "Check in or check out using your assigned staff ID.", icon: UserCheck, tone: "border-blue-200 bg-blue-50 text-blue-700" },
  { to: "/staff/face-attendance", title: "Device biometric", detail: "Face ID or fingerprint, as supported in the mobile app.", icon: Fingerprint, tone: "border-violet-200 bg-violet-50 text-violet-700" },
  { to: "/staff/face-attendance", title: "Facial recognition", detail: "Verify your identity with the camera.", icon: Camera, tone: "border-violet-200 bg-violet-50 text-violet-700" },
  { to: "/staff/qr-attendance", title: "Staff QR", detail: "Scan your staff identity card.", icon: QrCode, tone: "border-amber-200 bg-amber-50 text-amber-700" },
  { to: "/staff/attendance-inspection", title: "Attendance history", detail: "Review check-in, check-out, and movement records.", icon: ClipboardList, tone: "border-emerald-200 bg-emerald-50 text-emerald-700" },
];

export default function AttendanceHubPage() {
  return <main className="mx-auto max-w-6xl space-y-6"><header><p className="eyebrow">Staff operations</p><h1 className="mt-1 text-3xl font-black text-dark">Attendance</h1><p className="mt-2 max-w-2xl text-sm text-slate-500">Choose how you want to record today’s attendance. Every verification method follows the same check-in/out and movement-book rules.</p></header><section className="grid grid-cols-2 gap-4 lg:grid-cols-4">{options.map(({ to, title, detail, icon: Icon, tone }) => <Link key={to} to={to} className={`rounded-2xl border-2 p-5 transition hover:-translate-y-0.5 hover:shadow-md ${tone}`}><Icon size={26} /><h2 className="mt-4 font-black text-slate-900">{title}</h2><p className="mt-2 text-sm leading-5 text-slate-600">{detail}</p><span className="mt-5 inline-block text-sm font-black">Open →</span></Link>)}</section></main>;
}
