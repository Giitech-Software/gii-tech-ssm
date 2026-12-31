import { useCallback, useEffect, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  BarChart3,
  Bell,
  BookOpen,
  CalendarCheck,
  CheckCircle2,
  ClipboardList,
  GraduationCap,
  MessageCircle,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  UserCog,
  Users,
  WalletCards,
} from "lucide-react";
import {
  fetchOperationalMetrics,
  type OperationalMetrics,
} from "../services/OperationalMetricsService";
import { syncWorkflowEscalations } from "../services/WorkflowEscalationService";
import { backfillAstemTenant } from "../services/TenantMigrationService";
import { useAuth } from "../contexts/AuthContext";
import { fetchNotificationsForUser, type WorkflowNotification } from "../services/NotificationService";
import DashboardAlert from "./DashboardAlert";

interface OperationalDashboardProps {
  title: string;
  subtitle: string;
  showAccountMetrics?: boolean;
}

interface MetricCardProps {
  icon: ReactNode;
  label: string;
  value: string | number;
  detail: string;
  tone?: string;
}

const dashboardBanners = [
  { text: "Manage your entire school from one powerful dashboard", icon: <GraduationCap />, color: "from-blue-950 via-blue-700 to-cyan-400" },
  { text: "Connect administrators, teachers, students, parents, and staff", icon: <Users />, color: "from-indigo-950 via-blue-800 to-cyan-400" },
  { text: "Track student attendance accurately and effortlessly", icon: <CalendarCheck />, color: "from-emerald-950 via-emerald-700 to-lime-400" },
  { text: "Create assignments, manage submissions, and monitor progress", icon: <ClipboardList />, color: "from-yellow-300 via-amber-400 to-orange-500 text-slate-950" },
  { text: "Record grades and view academic performance in real time", icon: <BarChart3 />, color: "from-sky-950 via-sky-600 to-blue-400" },
  { text: "Keep parents informed about their children’s learning journey", icon: <MessageCircle />, color: "from-indigo-950 via-blue-700 to-violet-400" },
  { text: "Simplify school fees, staff finance, and student records", icon: <WalletCards />, color: "from-red-950 via-[#7c2d12] to-amber-500" },
  { text: "Use smart reports and analytics to make better decisions", icon: <Sparkles />, color: "from-teal-950 via-emerald-700 to-cyan-400" },
  { text: "Communicate faster with secure school messaging and alerts", icon: <Bell />, color: "from-amber-300 via-yellow-400 to-lime-400 text-slate-950" },
  { text: "ASTEM-SSM: smarter tools for better school management", icon: <CheckCircle2 />, color: "from-slate-950 via-blue-900 to-sky-500" },
  { text: "Administrators: see the full picture and lead with confidence", icon: <UserCog />, color: "from-violet-950 via-purple-700 to-fuchsia-400" },
  { text: "Teachers: plan lessons, grade work, and support every learner", icon: <ClipboardList />, color: "from-cyan-950 via-cyan-700 to-teal-400" },
  { text: "Students: stay organised, submit work, and track your progress", icon: <BookOpen />, color: "from-blue-950 via-indigo-700 to-purple-400" },
  { text: "Parents: stay close to attendance, results, fees, and updates", icon: <Users />, color: "from-orange-950 via-orange-600 to-yellow-300" },
  { text: "Staff: complete daily operations with clarity and less paperwork", icon: <ShieldCheck />, color: "from-green-950 via-green-700 to-emerald-300" },
  { text: "Use AI support to review learning patterns and make informed decisions", icon: <Sparkles />, color: "from-fuchsia-950 via-violet-800 to-cyan-400" },
  { text: "Give teachers and administrators intelligent help when it matters", icon: <Sparkles />, color: "from-slate-950 via-indigo-800 to-purple-400" },
];

const bannerVisuals = [
  { icon: "#FACC15", eyebrow: "#BAE6FD", headline: "#FFFFFF" }, { icon: "#FDBA74", eyebrow: "#FECDD3", headline: "#FFFFFF" }, { icon: "#FDE047", eyebrow: "#A7F3D0", headline: "#FFFFFF" }, { icon: "#172554", eyebrow: "#92400E", headline: "#172554" }, { icon: "#67E8F9", eyebrow: "#BAE6FD", headline: "#FFFFFF" },
  { icon: "#C4B5FD", eyebrow: "#DDD6FE", headline: "#FFFFFF" }, { icon: "#FDA4AF", eyebrow: "#FECDD3", headline: "#FFFFFF" }, { icon: "#5EEAD4", eyebrow: "#99F6E4", headline: "#FFFFFF" }, { icon: "#713F12", eyebrow: "#854D0E", headline: "#172554" }, { icon: "#93C5FD", eyebrow: "#BFDBFE", headline: "#FFFFFF" },
  { icon: "#F0ABFC", eyebrow: "#E9D5FF", headline: "#FFFFFF" }, { icon: "#99F6E4", eyebrow: "#A7F3D0", headline: "#FFFFFF" }, { icon: "#C4B5FD", eyebrow: "#DDD6FE", headline: "#FFFFFF" }, { icon: "#FED7AA", eyebrow: "#FFEDD5", headline: "#FFFFFF" }, { icon: "#86EFAC", eyebrow: "#BBF7D0", headline: "#FFFFFF" },
  { icon: "#F0ABFC", eyebrow: "#67E8F9", headline: "#FFFFFF" }, { icon: "#A5B4FC", eyebrow: "#C4B5FD", headline: "#FFFFFF" },
] as const;

const roleBannerIndexes: Record<string, number[]> = {
  superadmin: [1, 2, 3, 4, 6, 7, 9, 10, 15, 16],
  admin: [1, 2, 3, 4, 6, 7, 9, 10, 15, 16],
  teacher: [2, 3, 4, 7, 11, 15, 16],
  student: [3, 4, 12],
  parent: [2, 4, 5, 13],
  staff: [1, 2, 6, 14],
};

const currency = new Intl.NumberFormat("en-GH", {
  style: "currency",
  currency: "GHS",
  maximumFractionDigits: 0,
});

function MetricCard({ icon, label, value, detail, tone = "bg-primary/10 text-primary" }: MetricCardProps) {
  const border = tone.includes("emerald") ? "#10B981" : tone.includes("amber") || tone.includes("yellow") ? "#F59E0B" : tone.includes("cyan") || tone.includes("sky") ? "#0EA5E9" : tone.includes("rose") || tone.includes("red") ? "#EF4444" : tone.includes("violet") ? "#8B5CF6" : "#2563EB";
  return (
    <div style={{ borderLeftColor: border }} className="metric-card surface surface-hover min-w-0 rounded-l-xl border border-l-4 border-slate-200 bg-white p-4 sm:p-5">
      <div className="metric-card-content flex min-w-0 flex-col items-start gap-2">
        <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${tone}`}>{icon}</span>
        <span className="min-w-0 pt-1 text-sm font-semibold leading-5 text-slate-600">{label}</span>
      </div>
      <p className="mt-4 text-2xl font-black tracking-tight text-dark">{value}</p>
      <p className="mt-1 text-xs leading-5 text-slate-500">{detail}</p>
    </div>
  );
}

export default function OperationalDashboard({
  title,
  showAccountMetrics = false,
}: OperationalDashboardProps) {
  const { role, user } = useAuth();
  const [metrics, setMetrics] = useState<OperationalMetrics | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [syncing, setSyncing] = useState(false);
  const [syncMessage, setSyncMessage] = useState("");
  const [activeBanner, setActiveBanner] = useState(0);
  const [showStaticBanner, setShowStaticBanner] = useState(false);
  const [alerts, setAlerts] = useState<WorkflowNotification[]>([]);
  const [alertIndex, setAlertIndex] = useState(0);

  const roleSlides = roleBannerIndexes[role || ""] || roleBannerIndexes.admin;
  const displayedBannerIndex = showStaticBanner ? 0 : roleSlides[activeBanner];
  const emergencyAlerts = alerts.filter((item) => item.category === "alert");

  useEffect(() => {
    if (!metrics) return;
    const timer = window.setInterval(() => {
      if (showStaticBanner) {
        setShowStaticBanner(false);
        setActiveBanner(0);
      } else {
        setActiveBanner((current) => {
          if (current >= roleSlides.length - 1) {
            setShowStaticBanner(true);
            return current;
          }
          return current + 1;
        });
      }
    }, 3500);
    return () => window.clearInterval(timer);
  }, [metrics, roleSlides.length, showStaticBanner]);

  const loadMetrics = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      setMetrics(await fetchOperationalMetrics());
    } catch (loadError) {
      console.error("Failed to load operational metrics", loadError);
      setError("Operational metrics could not be loaded. Please try again.");
    } finally {
      setLoading(false);
    }
  }, []);

  const syncEscalations = async () => {
    setSyncing(true);
    setSyncMessage("");
    try {
      const result = await syncWorkflowEscalations();
      setSyncMessage(`${result.active} active alerts refreshed. ${result.resolved} resolved.`);
    } catch (syncError) {
      console.error("Failed to synchronize workflow alerts", syncError);
      setSyncMessage("Workflow alerts could not be synchronized.");
    } finally {
      setSyncing(false);
    }
  };
  const migrateTenant = async () => {
    setSyncing(true); setSyncMessage("");
    try {
      const preview = await backfillAstemTenant(true);
      const matchedTenants = Array.isArray(preview.matches) ? preview.matches : [];
      if (!Array.isArray(preview.matches)) throw new Error("Tenant preview is unavailable. Deploy the latest Functions before assigning tenant IDs.");
      const matches = matchedTenants.map(item => `${item.schoolName} → ${item.tenantId} (${item.count} record${item.count === 1 ? "" : "s"})`).join("\n");
      const confirmation = matches || "No matching school tenants found.";
      if (!matches || !window.confirm(`The following school tenant matches will be assigned:\n\n${confirmation}\n\n${preview.skipped} record${preview.skipped === 1 ? "" : "s"} will be skipped because no school could be identified. Continue?`)) return;
      const result = await backfillAstemTenant(false);
      setSyncMessage(`${result.updated} records assigned to their school tenants. ${result.skipped} records skipped because no school could be identified.`);
    }
    catch (migrationError) { setSyncMessage(migrationError instanceof Error ? migrationError.message : "Tenant assignment failed."); }
    finally { setSyncing(false); }
  };
  useEffect(() => {
    void loadMetrics();
  }, [loadMetrics]);

  useEffect(() => {
    if (!user?.uid || !role) return;
    // The dashboard is a communication surface as well as an operations view.
    // Load active announcements even after they have been read so that a
    // super-admin broadcast remains visible to the people it was sent to.
    void fetchNotificationsForUser({ userId: user.uid, role })
      .then((items) => { setAlerts(items); setAlertIndex(0); })
      .catch((loadError) => console.warn("Unable to load dashboard alerts", loadError));
  }, [role, user?.uid]);

  if (!metrics && loading) {
    return (
      <div className="surface flex min-h-80 items-center justify-center gap-3 text-sm text-slate-500">
        <RefreshCw className="animate-spin text-accent1" size={18} /> Loading operational dashboard...
      </div>
    );
  }

  if (!metrics) {
    return (
      <div className="rounded-xl border border-red-200 bg-red-50 p-5 text-sm text-red-700">
        <p>{error}</p>
        <button
          className="mt-3 inline-flex items-center gap-2 rounded-lg border border-red-300 bg-white px-3 py-2 font-semibold"
          onClick={() => void loadMetrics()}
          type="button"
        >
          <RefreshCw size={15} />
          Retry
        </button>
      </div>
    );
  }

  return (
    <div className="relative space-y-6">
      {emergencyAlerts[alertIndex] && <DashboardAlert alert={emergencyAlerts[alertIndex]} onDismiss={() => setAlertIndex((current) => current + 1)} />}
      <header className="dashboard-toolbar flex flex-wrap items-center justify-between gap-4 rounded-2xl border p-5 sm:p-6">
        <div>
          <p className="dashboard-toolbar-brand text-xs font-bold uppercase tracking-[0.24em]">ASTEM-SSM</p>
          <h1 className="dashboard-toolbar-title mt-1 text-xl font-black sm:text-2xl">{title}</h1>
        </div>
        <div className="dashboard-toolbar-actions flex flex-wrap items-center gap-3">
          <span className="dashboard-toolbar-updated min-w-[155px] whitespace-nowrap rounded-lg border px-4 py-2 text-sm font-bold">
            Updated {metrics.generatedAt.toLocaleTimeString()}
          </span>
          <button
            aria-label="Refresh operational metrics"
            className="dashboard-toolbar-refresh dashboard-toolbar-action inline-flex h-10 w-10 items-center justify-center rounded-lg border transition hover:-translate-y-0.5 disabled:cursor-wait disabled:opacity-60"
            disabled={loading}
            onClick={() => void loadMetrics()}
            title="Refresh operational metrics"
            type="button"
          >
            <RefreshCw className={loading ? "animate-spin" : ""} size={16} />
          </button>
          <button disabled={syncing} onClick={() => void syncEscalations()} type="button" className="dashboard-toolbar-sync dashboard-toolbar-action inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-sm font-bold transition hover:-translate-y-0.5 disabled:opacity-60">
            <Bell size={15} />
            {syncing ? "Syncing..." : "Sync alerts"}
          </button>
          <button disabled={syncing} onClick={() => void migrateTenant()} type="button" className="dashboard-toolbar-tenant dashboard-toolbar-action inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-sm font-bold transition hover:-translate-y-0.5 disabled:opacity-60">
            <ShieldCheck size={15} /> {syncing ? "Assigning tenants..." : "Assign tenant IDs"}
          </button>
        </div>
        <section aria-label="ASTEM-SSM highlights" className="dashboard-carousel dashboard-carousel-operational mt-5 w-full overflow-hidden rounded-2xl shadow-xl">
        <div className={`dashboard-carousel-slide ${showStaticBanner ? "dashboard-carousel-static" : ""} dashboard-carousel-shape-${displayedBannerIndex % 4} bg-gradient-to-br ${dashboardBanners[displayedBannerIndex].color}`} key={`${showStaticBanner}-${displayedBannerIndex}`}>
          <div className="dashboard-carousel-orb dashboard-carousel-orb-one" aria-hidden="true" />
          <div className="dashboard-carousel-orb dashboard-carousel-orb-two" aria-hidden="true" />
          <div className="dashboard-carousel-glow" aria-hidden="true" />
          <div className="dashboard-carousel-band" aria-hidden="true" />
          <div className="dashboard-carousel-grid" aria-hidden="true" />
          <div className="dashboard-carousel-content">
            <div className="dashboard-carousel-icon" style={{ color: bannerVisuals[displayedBannerIndex].icon }} aria-hidden="true">{dashboardBanners[displayedBannerIndex].icon}</div>
          <div className="dashboard-carousel-copy">
            <p className="dashboard-carousel-eyebrow text-xs font-bold uppercase tracking-[0.2em]" style={{ color: bannerVisuals[displayedBannerIndex].eyebrow }}>{showStaticBanner ? "ASTEM-SSM • Welcome to your school workspace" : "ASTEM-SSM • School management simplified"}</p>
            <h2 className="dashboard-carousel-headline mt-2 text-2xl font-black leading-tight sm:text-4xl" style={{ color: bannerVisuals[displayedBannerIndex].headline }}>{showStaticBanner ? "Everything your school needs, in one clear view" : dashboardBanners[displayedBannerIndex].text}</h2>
          </div>
          </div>
        </div>
        </section>
      </header>

      {error && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          {error}
        </div>
      )}
      {syncMessage && <div className="rounded-lg border border-teal-200 bg-teal-50 px-4 py-3 text-sm font-medium text-teal-800">{syncMessage}</div>}

      <section aria-label="Latest communications" className="rounded-2xl border-[3px] border-blue-600 bg-white shadow-sm">
        <div className="flex items-center justify-between gap-3 border-b border-blue-100 px-4 py-3 sm:px-5">
          <div><h2 className="text-base font-semibold text-slate-950">Latest communications</h2><p className="text-sm text-slate-500">Announcements and alerts sent to your audience.</p></div>
          <Link to="/notifications" className="inline-flex items-center gap-1 text-sm font-semibold text-blue-700 hover:text-blue-900">View all <ArrowRight size={15} /></Link>
        </div>
        <div className="divide-y divide-blue-100">
          {alerts.slice(0, 2).map((item) => <Link key={item.id} to={`/notifications?notification=${encodeURIComponent(item.id)}`} className="block px-4 py-3 transition hover:bg-blue-50 sm:px-5"><div className="flex items-start justify-between gap-3"><p className="font-semibold text-slate-950">{item.title}</p><span className="shrink-0 rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-bold uppercase text-slate-600">{item.category}</span></div><p className="mt-1 line-clamp-2 text-sm text-slate-600">{item.message}</p></Link>)}
          {!alerts.length && <p className="px-4 py-5 text-sm text-slate-500 sm:px-5">No active communications.</p>}
        </div>
      </section>

      <section aria-label="Key metrics">
        <div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-4">
          <MetricCard
            detail={`${metrics.totalStudents} student profiles total`}
            icon={<GraduationCap size={18} />}
            label="Active students"
            tone="bg-blue-50 text-primary"
            value={metrics.activeStudents}
          />
          <MetricCard
            detail={`${metrics.totalParents} parent profiles`}
            icon={<Users size={18} />}
            label="Parent profiles"
            tone="bg-sky-50 text-accent1"
            value={metrics.totalParents}
          />
          <MetricCard
            detail={`${metrics.totalStaff} staff profiles`}
            icon={<ShieldCheck size={18} />}
            label="Staff profiles"
            tone="bg-violet-50 text-violet-700"
            value={metrics.totalStaff}
          />
          <MetricCard
            detail={`${metrics.studentsWithBalances} student ledgers`}
            icon={<WalletCards size={18} />}
            label="Outstanding fees"
            tone="bg-yellow-50 text-yellow-700"
            value={currency.format(metrics.outstandingFees)}
          />
          <MetricCard
            detail={`${metrics.attendanceTodayRecords} attendance records today`}
            icon={<CalendarCheck size={18} />}
            label="Attendance today"
            tone="bg-emerald-50 text-accent2"
            value={`${metrics.attendanceTodayRate}%`}
          />
        </div>
      </section>

      {showAccountMetrics && (
        <section>
          <div className="mb-3 flex items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-slate-950">
                Account registry
              </h2>
              <p className="text-sm text-slate-500">
                Authentication profiles by operational role.
              </p>
            </div>
            <Link
              className="inline-flex items-center gap-1 text-sm font-medium text-blue-700 hover:text-blue-900"
              to="/superadmin/users"
            >
              Manage accounts
              <ArrowRight size={15} />
            </Link>
          </div>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
            <MetricCard
              detail="All registered profiles"
              icon={<UserCog size={18} />}
              label="Accounts"
              tone="bg-blue-50 text-blue-700"
              value={metrics.accounts.total}
            />
            <MetricCard
              detail="System oversight"
              icon={<ShieldCheck size={18} />}
              label="Super admins"
              tone="bg-violet-50 text-violet-700"
              value={metrics.accounts.superadmins}
            />
            <MetricCard
              detail="School administrators"
              icon={<ShieldCheck size={18} />}
              label="Admins"
              tone="bg-amber-50 text-amber-700"
              value={metrics.accounts.admins}
            />
            <MetricCard
              detail="Teaching accounts"
              icon={<Users size={18} />}
              label="Teachers"
              tone="bg-emerald-50 text-emerald-700"
              value={metrics.accounts.teachers}
            />
            <MetricCard
              detail="Student logins"
              icon={<GraduationCap size={18} />}
              label="Students"
              tone="bg-cyan-50 text-cyan-700"
              value={metrics.accounts.students}
            />
            <MetricCard
              detail="Family access"
              icon={<Users size={18} />}
              label="Parents"
              tone="bg-rose-50 text-rose-700"
              value={metrics.accounts.parents}
            />
          </div>
        </section>
      )}

    </div>
  );
}
