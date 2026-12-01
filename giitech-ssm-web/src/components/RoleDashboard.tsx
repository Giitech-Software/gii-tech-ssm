import { useCallback, useEffect, useState, type ReactNode } from "react";
import { AlertTriangle, ArrowRight, Bell, BookOpen, CalendarCheck, ClipboardCheck, GraduationCap, MessageCircle, RefreshCw, Sparkles, Users, X } from "lucide-react";
import { Link } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";
import {
  fetchParentDashboard,
  fetchStudentDashboard,
  fetchTeacherDashboard,
  type RoleDashboardData,
} from "../services/RoleDashboardService";

interface RoleDashboardProps {
  role: "teacher" | "student" | "parent";
}

const metricIcons = [GraduationCap, CalendarCheck, ClipboardCheck, BookOpen, Users];
const metricTones = ["bg-blue-50 text-primary", "bg-emerald-50 text-emerald-700", "bg-amber-50 text-amber-700", "bg-sky-50 text-accent1", "bg-violet-50 text-violet-700"];
const metricBorders = ["#2563EB", "#10B981", "#F59E0B", "#0EA5E9", "#8B5CF6"];
const roleBannerLabels = { teacher: "Teaching and learning", student: "Learning progress", parent: "Family learning view" } as const;

const roleBanners: Record<"teacher" | "student" | "parent", { text: string; icon: ReactNode; color: string }[]> = {
  teacher: [
    { text: "Plan lessons, grade work, and support every learner", icon: <BookOpen />, color: "from-indigo-950 via-blue-800 to-cyan-400" },
    { text: "Keep attendance and assessment responsibilities on track", icon: <ClipboardCheck />, color: "from-emerald-950 via-teal-700 to-lime-400" },
    { text: "Turn classroom insight into meaningful student progress", icon: <Sparkles />, color: "from-violet-950 via-purple-700 to-fuchsia-400" },
    { text: "Keep feedback, submissions, and follow-up work organised", icon: <MessageCircle />, color: "from-red-950 via-[#7c2d12] to-amber-500" },
    { text: "Make every assessment an opportunity to improve learning", icon: <GraduationCap />, color: "from-sky-950 via-blue-700 to-indigo-400" },
  ],
  student: [
    { text: "Stay organised, submit work, and own your progress", icon: <GraduationCap />, color: "from-blue-950 via-blue-700 to-sky-400" },
    { text: "Find your learning materials and assignments in one place", icon: <BookOpen />, color: "from-cyan-950 via-cyan-700 to-teal-400" },
    { text: "See your grades, attendance, and next steps clearly", icon: <Sparkles />, color: "from-violet-950 via-indigo-700 to-purple-400" },
    { text: "Build strong learning habits with everything in one place", icon: <ClipboardCheck />, color: "from-emerald-950 via-green-700 to-lime-400" },
    { text: "Stay connected to announcements and school activities", icon: <Bell />, color: "from-orange-950 via-orange-700 to-amber-300" },
  ],
  parent: [
    { text: "Stay close to attendance, results, fees, and updates", icon: <Users />, color: "from-orange-950 via-orange-700 to-yellow-300" },
    { text: "Follow your child’s learning journey with confidence", icon: <GraduationCap />, color: "from-blue-950 via-indigo-700 to-violet-400" },
    { text: "Keep every important school conversation within reach", icon: <MessageCircle />, color: "from-red-950 via-[#7c2d12] to-amber-500" },
    { text: "Understand progress early and support the next step", icon: <Sparkles />, color: "from-emerald-950 via-teal-700 to-cyan-400" },
    { text: "Manage school fees and family records with clarity", icon: <ClipboardCheck />, color: "from-amber-300 via-yellow-500 to-orange-600" },
    { text: "Stay connected to the people guiding your child", icon: <Bell />, color: "from-violet-950 via-purple-700 to-fuchsia-400" },
  ],
};

export default function RoleDashboard({ role }: RoleDashboardProps) {
  const { user } = useAuth();
  const [data, setData] = useState<RoleDashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [activeBanner, setActiveBanner] = useState(0);
  const [showStaticBanner, setShowStaticBanner] = useState(true);
  const [dismissedAlertId, setDismissedAlertId] = useState<string | null>(null);
  const banners = roleBanners[role];

  useEffect(() => {
    const introTimer = window.setTimeout(() => setShowStaticBanner(false), 7000);
    return () => window.clearTimeout(introTimer);
  }, []);

  useEffect(() => {
    if (showStaticBanner) return;
    const timer = window.setInterval(() => setActiveBanner((current) => (current + 1) % banners.length), 5000);
    return () => window.clearInterval(timer);
  }, [banners.length, showStaticBanner]);

  const load = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    setError("");
    try {
      const dashboard =
        role === "teacher"
          ? await fetchTeacherDashboard(user.uid)
          : role === "student"
            ? await fetchStudentDashboard(user.uid)
            : await fetchParentDashboard(user.uid);
      if (!dashboard) throw new Error("Your role profile could not be found.");
      setData(dashboard);
    } catch (loadError) {
      console.error(loadError);
      setError(loadError instanceof Error ? loadError.message : "Unable to load your dashboard.");
    } finally {
      setLoading(false);
    }
  }, [role, user]);

  useEffect(() => {
    void load();
  }, [load]);

  if (!data && loading) return <div className="surface flex min-h-64 items-center justify-center text-sm text-slate-500"><RefreshCw className="mr-2 animate-spin text-accent1" size={17} />Loading dashboard...</div>;
  if (!data) return <p className="rounded-xl border border-red-200 bg-red-50 p-5 text-sm text-red-700">{error}</p>;
  const emergencyAlert = data.notifications.find((item) => item.category === "alert" && item.id !== dismissedAlertId);

  return (
    <div className="space-y-6">
      <header className={`dashboard-carousel relative overflow-hidden rounded-2xl shadow-xl bg-gradient-to-br ${showStaticBanner ? "from-slate-950 via-blue-900 to-sky-500" : banners[activeBanner].color}`}>
        <div className="dashboard-carousel-slide dashboard-carousel-role-slide" key={`${showStaticBanner}-${activeBanner}`}>
          <div className="dashboard-carousel-orb dashboard-carousel-orb-one" aria-hidden="true" />
          <div className="dashboard-carousel-orb dashboard-carousel-orb-two" aria-hidden="true" />
          <div className="dashboard-carousel-glow" aria-hidden="true" />
          <div className="dashboard-carousel-grid" aria-hidden="true" />
          <div className="dashboard-carousel-content">
            <div className="dashboard-carousel-icon text-yellow-300" aria-hidden="true">{showStaticBanner ? <GraduationCap /> : banners[activeBanner].icon}</div>
            <div className="dashboard-carousel-copy">
              <p className="dashboard-carousel-eyebrow text-xs font-bold uppercase tracking-[0.2em]">{showStaticBanner ? "ASTEM-SSM • Welcome to your school workspace" : `ASTEM-SSM • ${roleBannerLabels[role]}`}</p>
              <h1 className="dashboard-carousel-headline mt-2 text-2xl font-black leading-tight text-white sm:text-4xl">{showStaticBanner ? "Everything your school needs, in one clear view" : banners[activeBanner].text}</h1>
            </div>
          </div>
        </div>
        <button type="button" title="Refresh dashboard" aria-label="Refresh dashboard" disabled={loading} onClick={() => void load()} className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-white/30 bg-white/10 text-white transition hover:bg-white/20 disabled:opacity-60"><RefreshCw className={loading ? "animate-spin" : ""} size={16} /></button>
      </header>
      {emergencyAlert && <div className="flex items-start gap-3 rounded-2xl border border-red-300 bg-red-50 p-4 text-red-950 shadow-sm"><AlertTriangle className="dashboard-emergency-alert-icon mt-0.5 shrink-0 text-red-600" size={22} aria-hidden="true" /><span className="min-w-0 flex-1"><span className="block text-xs font-black uppercase tracking-[0.16em] text-red-700">Emergency alert</span><span className="mt-1 block text-base font-bold">{emergencyAlert.title}</span><span className="mt-1 block text-sm text-red-900">{emergencyAlert.message}</span></span><button type="button" title="Dismiss alert" aria-label="Dismiss alert" onClick={() => setDismissedAlertId(emergencyAlert.id)} className="ml-auto shrink-0 rounded-full p-1 text-red-600 transition hover:bg-red-200 hover:text-red-900"><X size={19} /></button></div>}
      {error && <p className="border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">{error}</p>}
      <section className={`role-dashboard-metrics role-dashboard-metrics-${role} grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5`}>
        {data.metrics.map((metric, index) => { const Icon = metricIcons[index % metricIcons.length]; return <div key={metric.label} style={{ borderLeftColor: metricBorders[index % metricBorders.length] }} className="surface surface-hover min-w-0 rounded-l-xl border border-l-4 border-slate-200 bg-white p-4 sm:p-5"><div className="role-dashboard-metric-content flex items-start gap-3"><span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${metricTones[index % metricTones.length]}`}><Icon size={19} /></span><p className="pt-1 text-xs font-bold uppercase leading-5 tracking-[0.12em] text-slate-500">{metric.label}</p></div><p className="mt-4 text-2xl font-black tracking-tight text-dark">{metric.value}</p><p className="mt-1 text-xs leading-5 text-slate-500">{metric.detail}</p></div>; })}
      </section>
      <section className="grid gap-6 xl:grid-cols-[minmax(0,1.1fr)_minmax(320px,0.9fr)]">
        <div>
          <h2 className="text-base font-semibold text-slate-950">Action queue</h2>
          <p className="mb-3 text-sm text-slate-500">The next work items that deserve attention.</p>
          <div className="teacher-action-queue grid gap-3 rounded-xl border-[3px] border-amber-600 bg-white p-3 shadow-none md:grid-cols-3">
            {data.queues.map((item) => <Link key={item.label} to={item.route} className="flex min-h-28 items-center gap-3 rounded-xl border-[3px] border-emerald-600 p-4 transition hover:bg-emerald-50"><span className="min-w-0 flex-1"><span className="block text-sm font-medium text-slate-950">{item.label}</span><span className="mt-1 block text-xs text-slate-500">{item.detail}</span></span><strong className="text-sm text-indigo-700">{item.value}</strong><ArrowRight size={16} className="shrink-0 text-indigo-400" /></Link>)}
          </div>
        </div>
        <div>
          <div className="flex items-center justify-between gap-3">
            <div><h2 className="text-base font-semibold text-slate-950">Notifications</h2><p className="mb-3 text-sm text-slate-500">Active workflow alerts and school notices.</p></div>
            <Link to="/notifications" title="Open notifications" className="text-slate-500 hover:text-slate-900"><Bell size={18} /></Link>
          </div>
          <div className="teacher-dashboard-notifications divide-y divide-violet-100 overflow-hidden rounded-xl border-[3px] border-violet-600 bg-white shadow-sm">
            {data.notifications.slice(0, 4).map((item) => <Link key={item.id} to={item.route || "/notifications"} className="block p-4 hover:bg-slate-50"><p className="text-sm font-medium text-slate-950">{item.title}</p><p className="mt-1 text-xs text-slate-500">{item.message}</p></Link>)}
            {!data.notifications.length && <p className="p-4 text-sm text-slate-500">No active notifications.</p>}
          </div>
        </div>
      </section>
      <section>
        <h2 className="text-base font-semibold text-slate-950">Workspace</h2>
        <p className="mb-3 text-sm text-slate-500">Frequently used tools for your role.</p>
        <div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-4">{data.links.map((item, index) => { const Icon = metricIcons[index % metricIcons.length]; return <Link key={item.label} to={item.route} style={{ borderLeftColor: metricBorders[index % metricBorders.length] }} className="surface surface-hover group rounded-l-xl border border-l-4 border-slate-200 bg-white p-4 sm:p-5"><span className={`flex h-10 w-10 items-center justify-center rounded-xl ${metricTones[index % metricTones.length]} transition-colors`}><Icon size={19} /></span><p className="mt-4 text-sm font-bold text-dark">{item.label}</p><p className="mt-1 text-xs leading-5 text-slate-500">{item.detail}</p><ArrowRight className="mt-4 text-slate-300 transition group-hover:translate-x-1 group-hover:text-primary" size={16} /></Link>; })}</div>
      </section>
    </div>
  );
}
