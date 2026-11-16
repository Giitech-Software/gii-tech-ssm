import { Link } from "react-router-dom";
import { CalendarCheck, MessageCircle } from "lucide-react";

export default function StaffDashboard() {
  const tools = [
    { to: "/staff/attendance", title: "Staff Check-in/out", detail: "Record your staff check-in, check-out, return, and attendance verification.", icon: CalendarCheck },
    { to: "/staff/messages", title: "Communication", detail: "Send and receive operational messages with the school team.", icon: MessageCircle },
  ];
  return <div className="mx-auto max-w-5xl space-y-6"><div className="rounded-2xl bg-primary p-7 text-white shadow-lg"><p className="text-sm font-semibold uppercase tracking-wider text-blue-100">Limited staff portal</p><h1 className="mt-2 text-3xl font-bold">Welcome to your staff workspace</h1><p className="mt-2 max-w-2xl text-sm leading-6 text-blue-100">Access only the attendance and communication tools assigned to non-teaching staff.</p></div><div className="grid gap-4 md:grid-cols-2">{tools.map(({ to, title, detail, icon: Icon }, index) => { const attendance = index === 0; return <Link key={to} to={to} className={`group rounded-2xl border-2 p-6 shadow-md transition hover:-translate-y-1 hover:shadow-xl ${attendance ? "border-blue-300 bg-blue-50 hover:border-blue-500" : "border-violet-300 bg-violet-50 hover:border-violet-500"}`}><span className={`flex h-14 w-14 items-center justify-center rounded-2xl shadow-sm ${attendance ? "bg-blue-600 text-white" : "bg-violet-600 text-white"}`}><Icon size={26} /></span><h2 className="mt-4 text-lg font-bold text-slate-900">{title}</h2><p className="mt-2 text-sm leading-6 text-slate-600">{detail}</p><span className={`mt-4 inline-block text-sm font-bold ${attendance ? "text-blue-700" : "text-violet-700"}`}>Open workspace →</span></Link>; })}</div></div>;
}
