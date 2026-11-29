import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { CalendarCheck, MessageCircle, RefreshCw, ShieldCheck, Users } from "lucide-react";

const staffBanners = [
  { text: "Complete daily attendance tasks with confidence", icon: <CalendarCheck />, color: "from-blue-950 via-blue-700 to-cyan-400" },
  { text: "Stay connected with the school operations team", icon: <MessageCircle />, color: "from-violet-950 via-purple-700 to-fuchsia-400" },
  { text: "Keep essential school operations moving smoothly", icon: <ShieldCheck />, color: "from-emerald-950 via-green-700 to-lime-400" },
  { text: "Work with clarity across your school community", icon: <Users />, color: "from-orange-950 via-red-700 to-yellow-300" },
];

export default function StaffDashboard() {
  const [activeBanner, setActiveBanner] = useState(0);
  const [showStaticBanner, setShowStaticBanner] = useState(true);

  useEffect(() => {
    const introTimer = window.setTimeout(() => setShowStaticBanner(false), 7000);
    return () => window.clearTimeout(introTimer);
  }, []);

  useEffect(() => {
    if (showStaticBanner) return;
    const timer = window.setInterval(() => setActiveBanner((current) => (current + 1) % staffBanners.length), 5000);
    return () => window.clearInterval(timer);
  }, [showStaticBanner]);

  const tools = [
    { to: "/staff/attendance", title: "Staff Check-in/out", detail: "Record your staff check-in, check-out, return, and attendance verification.", icon: CalendarCheck },
    { to: "/staff/messages", title: "Communication", detail: "Send and receive operational messages with the school team.", icon: MessageCircle },
  ];

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <header className={`dashboard-carousel relative overflow-hidden rounded-2xl shadow-xl bg-gradient-to-br ${showStaticBanner ? "from-slate-950 via-blue-900 to-sky-500" : staffBanners[activeBanner].color}`}>
        <div className="dashboard-carousel-slide" key={`${showStaticBanner}-${activeBanner}`}>
          <div className="dashboard-carousel-orb dashboard-carousel-orb-one" aria-hidden="true" />
          <div className="dashboard-carousel-orb dashboard-carousel-orb-two" aria-hidden="true" />
          <div className="dashboard-carousel-glow" aria-hidden="true" />
          <div className="dashboard-carousel-grid" aria-hidden="true" />
          <div className="dashboard-carousel-content">
            <div className="dashboard-carousel-icon text-yellow-300" aria-hidden="true">{showStaticBanner ? <ShieldCheck /> : staffBanners[activeBanner].icon}</div>
            <div className="dashboard-carousel-copy">
              <p className="dashboard-carousel-eyebrow text-xs font-bold uppercase tracking-[0.2em]">{showStaticBanner ? "ASTEM-SSM • Welcome to your school workspace" : "ASTEM-SSM • Non-teaching staff workspace"}</p>
              <h1 className="dashboard-carousel-headline mt-2 text-2xl font-black leading-tight text-white sm:text-4xl">{showStaticBanner ? "Everything your school needs, in one clear view" : staffBanners[activeBanner].text}</h1>
            </div>
          </div>
        </div>
        <button type="button" title="Refresh dashboard" aria-label="Refresh dashboard" onClick={() => window.location.reload()} className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-white/30 bg-white/10 text-white transition hover:bg-white/20"><RefreshCw size={16} /></button>
      </header>
      <div className="grid gap-4 md:grid-cols-2">
        {tools.map(({ to, title, detail, icon: Icon }, index) => {
          const attendance = index === 0;
          return <Link key={to} to={to} className={`group rounded-2xl border-[3px] p-6 ${attendance ? "border-blue-600 bg-blue-50" : "border-violet-600 bg-violet-50"}`}><span className={`flex h-14 w-14 items-center justify-center rounded-2xl ${attendance ? "bg-blue-600 text-white" : "bg-violet-600 text-white"}`}><Icon size={26} /></span><h2 className="mt-4 text-lg font-bold text-slate-900">{title}</h2><p className="mt-2 text-sm leading-6 text-slate-600">{detail}</p><span className={`mt-4 inline-block text-sm font-bold ${attendance ? "text-blue-700" : "text-violet-700"}`}>Open workspace →</span></Link>;
        })}
      </div>
    </div>
  );
}
