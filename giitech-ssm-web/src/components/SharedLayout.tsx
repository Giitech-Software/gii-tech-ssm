import { useEffect, useState } from "react";
import { NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import {
  BarChart3,
  Activity,
  Award,
  ArrowLeftRight,
  ArchiveRestore,
  AlertTriangle,
  CalendarRange,
  ArrowUpRight,
  Bell,
  BookOpen,
  Building,
  Calendar,
  CalendarCheck2,
  CheckCircle2,
  ChevronLeft,
  ChevronDown,
  ClipboardList,
  ClipboardCheck,
  DollarSign,
  FileBarChart2,
  FileText,
  ReceiptText,
  GraduationCap,
  Home,
  HardHat,
  Layers,
  Link2,
  LibraryBig,
  Plus,
  WalletCards,
  LogOut,
  Menu,
  Megaphone,
  MessageCircle,
  Send,
  ShieldCheck,
  Settings2,
  Sparkles,
  UploadCloud,
  Users,
  UserCog,
  UserCheck,
  UserPlus,
  Wrench,
} from "lucide-react";
import { arrayUnion, collection, onSnapshot, query, updateDoc, where, getDocs, doc } from "firebase/firestore";
import { useAuth } from "../contexts/AuthContext";
import { db } from "../firebaseConfig";
import { TENANT_ID } from "../config/tenant";

type NavItem = {
  to: string;
  label: string;
  icon: React.ReactNode;
  roles: string[];
  badge?: number;
};

const roleTitles: Record<string, string> = {
  superadmin: "Super Admin",
  admin: "Administrator",
  teacher: "Teacher",
  student: "Student",
  parent: "Parent",
  staff: "Non-Teaching Staff",
};

const normalizeEmail = (value: unknown) => String(value || "").trim().toLowerCase();
const notificationReadKey = (userId: string) => `giitech:notifications-read:${userId}`;
const locallyReadNotifications = (userId: string) => {
  try { return new Set<string>(JSON.parse(localStorage.getItem(notificationReadKey(userId)) || "[]")); }
  catch { return new Set<string>(); }
};

const SharedLayout = () => {
  const [desktopCollapsed, setDesktopCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [messageUnreadCount, setMessageUnreadCount] = useState(0);
  const [notificationUnreadCount, setNotificationUnreadCount] = useState(0);
  const [localReadNotificationIds, setLocalReadNotificationIds] = useState<Set<string>>(new Set());
  const [liveAnnouncementIds, setLiveAnnouncementIds] = useState<Set<string>>(new Set());
  const [openAdminGroup, setOpenAdminGroup] = useState<string | null>(null);
  const [collapsedAdminGroups, setCollapsedAdminGroups] = useState<Set<string>>(new Set());
  const { user, role, tenantName, tenantCode, tenantLogoUrl, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => setMobileOpen(false), [location.pathname]);

  useEffect(() => {
    if (!user?.uid) return;
    const refresh = () => setLocalReadNotificationIds(locallyReadNotifications(user.uid));
    refresh();
    window.addEventListener("giitech:notifications-read", refresh);
    return () => window.removeEventListener("giitech:notifications-read", refresh);
  }, [user?.uid]);

  useEffect(() => {
    if (!user?.email) return;

    const messagesQuery = query(
      collection(db, "messages"),
      where("participants", "array-contains", user.email)
    );

    return onSnapshot(
      messagesQuery,
      (snapshot) => {
        const unread = snapshot.docs.filter(({ data }) => {
          const message = data();
          const currentEmail = normalizeEmail(user.email);
          const senderEmail = normalizeEmail(message.sender);
          const readBy = Array.isArray(message.readBy)
            ? message.readBy.map(normalizeEmail)
            : [];
          return senderEmail !== currentEmail && !readBy.includes(currentEmail) && message.read !== true;
        }).length;
        setMessageUnreadCount(unread);
      },
      (error) => console.warn("Unable to load unread messages:", error)
    );
  }, [user?.email]);

  useEffect(() => {
    if (!user?.uid || !role) return;
    const announcementAudiences = role === "admin" || role === "superadmin" ? ["all", "admin"] : ["all", role];
    const legacyQuery = query(
        collection(db, "schoolAnnouncements"),
        where("tenantId", "==", TENANT_ID),
        where("published", "==", true),
        where("audience", "in", announcementAudiences),
      );
    const audiencesQuery = query(collection(db, "schoolAnnouncements"), where("tenantId", "==", TENANT_ID), where("published", "==", true), where("audiences", "array-contains-any", ["all", role]));
    const ids = new Set<string>();
    const unsubscribeLegacy = onSnapshot(legacyQuery, (snapshot) => { snapshot.docs.forEach((item) => ids.add(item.id)); setLiveAnnouncementIds(new Set(ids)); },
      (error) => console.warn("Unable to track active announcements:", error),
    );
    const unsubscribeAudiences = onSnapshot(audiencesQuery, (snapshot) => { snapshot.docs.forEach((item) => ids.add(item.id)); setLiveAnnouncementIds(new Set(ids)); },
      (error) => console.warn("Unable to track multi-audience announcements:", error),
    );
    return () => { unsubscribeLegacy(); unsubscribeAudiences(); };
  }, [role, user?.uid]);

  useEffect(() => {
    if (!user?.uid) {
      setNotificationUnreadCount(0);
      return;
    }

    const notificationQueries = [
      query(collection(db, "notifications"), where("tenantId", "==", TENANT_ID), where("recipientUserId", "==", user.uid)),
      query(collection(db, "notifications"), where("tenantId", "==", TENANT_ID), where("recipientRoles", "array-contains", role || "")),
      query(collection(db, "notifications"), where("tenantId", "==", TENANT_ID), where("target", "==", "all")),
    ];
    const records = new Map<string, Record<string, unknown>>();
    const updateCount = () => setNotificationUnreadCount([...records.values()].filter((notification) => {
      const readBy = Array.isArray(notification.readBy) ? notification.readBy.map(String).map(normalizeEmail) : [];
      const linkedAnnouncementExists = !notification.sourceAnnouncementId || notification.recipientUserId === user.uid || liveAnnouncementIds.has(String(notification.sourceAnnouncementId));
      const readByUser = readBy.includes(normalizeEmail(user.email)) || readBy.includes(normalizeEmail(user.uid));
      return linkedAnnouncementExists && notification.active !== false && notification.read !== true && !readByUser && !localReadNotificationIds.has(String(notification.id || ""));
    }).length);
    const unsubscribers = notificationQueries.map((notificationsQuery) => onSnapshot(
      notificationsQuery,
      (snapshot) => {
        snapshot.docChanges().forEach((change) => {
          if (change.type === "removed") records.delete(change.doc.id);
          else records.set(change.doc.id, { id: change.doc.id, ...change.doc.data() });
        });
        updateCount();
      },
      (error) => console.warn("Unable to load unread notifications:", error),
    ));
    return () => unsubscribers.forEach((unsubscribe) => unsubscribe());
  }, [liveAnnouncementIds, localReadNotificationIds, role, user?.uid]);

  // The header bell is the global attention indicator. Sidebar badges remain
  // separated by channel, while the bell surfaces all unread incoming items.
  const unreadCount = notificationUnreadCount + messageUnreadCount;

  useEffect(() => {
    if (!user?.email || !location.pathname.includes("/messages")) return;
    const markViewed = async () => {
      const snapshot = await getDocs(query(collection(db, "messages"), where("participants", "array-contains", user.email)));
      await Promise.all(snapshot.docs.filter((item) => {
        const data = item.data();
        const currentEmail = normalizeEmail(user.email);
        const readBy = Array.isArray(data.readBy) ? data.readBy.map(normalizeEmail) : [];
        return normalizeEmail(data.sender) !== currentEmail && !readBy.includes(currentEmail) && data.read !== true;
      }).map((item) => updateDoc(doc(db, "messages", item.id), { read: true, readBy: arrayUnion(user.email) })));
    };
    void markViewed().catch((error) => console.warn("Unable to mark messages as read:", error));
  }, [location.pathname, user?.email]);

  const navItems: NavItem[] = [
    { to: "/admin/departments", label: "Departments", icon: <Building size={18} />, roles: ["superadmin", "admin"] },
    { to: "/admin/school-branding", label: "School branding", icon: <Building size={18} />, roles: ["superadmin", "admin"] },
    { to: "/admin/academic-years", label: "Academic Years and Terms", icon: <CalendarRange size={18} />, roles: ["superadmin", "admin"] },
    { to: "/admin/classes", label: "Classes", icon: <Layers size={18} />, roles: ["superadmin", "admin"] },
    { to: "/admin/streams", label: "Streams", icon: <GraduationCap size={18} />, roles: ["superadmin", "admin"] },
    { to: "/admin/students", label: "Students", icon: <GraduationCap size={18} />, roles: ["superadmin", "admin"] },
    { to: "/admin/parents", label: "Parents", icon: <Users size={18} />, roles: ["superadmin", "admin"] },
    { to: "/admin/create-student", label: "Create Student", icon: <UserPlus size={18} />, roles: ["superadmin", "admin"] },
    { to: "/admin/staff", label: "Staff", icon: <Users size={18} />, roles: ["superadmin", "admin"] },
    { to: "/admin/staff-payroll-print", label: "Print Staff Payroll", icon: <FileText size={18} />, roles: ["superadmin", "admin"] },
    { to: "/admin/create-staff", label: "Create Staff", icon: <UserPlus size={18} />, roles: ["superadmin", "admin"] },
    { to: "/admin/signup-requests", label: "Signup Requests", icon: <ClipboardCheck size={18} />, roles: ["superadmin", "admin"] },
    { to: "/admin/student-attendance", label: "Student Attendance", icon: <CalendarCheck2 size={18} />, roles: ["superadmin", "admin"] },
    { to: "/admin/staff-attendance", label: "Staff Attendance", icon: <Calendar size={18} />, roles: ["superadmin", "admin"] },
    { to: "/staff/attendance-capture", label: "Record Staff Attendance", icon: <Calendar size={18} />, roles: ["staff"] },
    { to: "/admin/attendance-administration", label: "Attendance Administration", icon: <Settings2 size={18} />, roles: ["superadmin", "admin"] },
    { to: "/admin/archive", label: "Graduated / Archive", icon: <ArchiveRestore size={18} />, roles: ["superadmin", "admin"] },
    { to: "/admin/graduation-archive", label: "Graduation Archive", icon: <ArchiveRestore size={18} />, roles: ["superadmin", "admin"] },
    { to: "/admin/grading", label: "Grading Configuration", icon: <BookOpen size={18} />, roles: ["superadmin", "admin"] },
    { to: "/admin/technical-vocational", label: "SHTS & NVTI Workspace", icon: <Wrench size={18} />, roles: ["superadmin", "admin"] },
    { to: "/admin/apprenticeships", label: "Apprenticeship Management", icon: <HardHat size={18} />, roles: ["superadmin", "admin"] },
    { to: "/admin/technical-certifications", label: "SHTS & NVTI Certifications", icon: <Award size={18} />, roles: ["superadmin", "admin"] },
    { to: "/admin/technical-vocational-reports", label: "SHTS & NVTI Reports", icon: <BarChart3 size={18} />, roles: ["superadmin", "admin"] },
    { to: "/admin/technical-approvals", label: "SHTS & NVTI Approvals", icon: <ShieldCheck size={18} />, roles: ["superadmin", "admin"] },
    { to: "/admin/technical-evidence", label: "SHTS & NVTI Evidence", icon: <UploadCloud size={18} />, roles: ["superadmin", "admin"] },
    { to: "/admin/technical-eligibility", label: "SHTS & NVTI Eligibility", icon: <CheckCircle2 size={18} />, roles: ["superadmin", "admin"] },
    { to: "/admin/technical-analytics", label: "SHTS & NVTI Analytics", icon: <BarChart3 size={18} />, roles: ["superadmin", "admin"] },
    { to: "/admin/rankings", label: "Student Rankings", icon: <BarChart3 size={18} />, roles: ["superadmin", "admin"] },
    { to: "/admin/payment-intents", label: "Payment Intents", icon: <DollarSign size={18} />, roles: ["superadmin", "admin"] },
    { to: "/admin/ai-audit", label: "AI Grading Audit", icon: <ShieldCheck size={18} />, roles: ["superadmin", "admin"] },
    { to: "/admin/ai-settings", label: "AI Usage Settings", icon: <ShieldCheck size={18} />, roles: ["superadmin", "admin"] },
    { to: "/admin/ai-usage", label: "AI Usage Report", icon: <BarChart3 size={18} />, roles: ["superadmin", "admin"] },
    { to: "/admin/ai-costs", label: "AI Cost Controls", icon: <DollarSign size={18} />, roles: ["superadmin", "admin"] },
    { to: "/admin/ai-alerts", label: "AI Budget Alerts", icon: <AlertTriangle size={18} />, roles: ["superadmin", "admin"] },
    { to: "/admin/ai-monthly-costs", label: "AI Monthly Costs", icon: <BarChart3 size={18} />, roles: ["superadmin", "admin"] },
    { to: "/admin/activity", label: "Activity Logs", icon: <Activity size={18} />, roles: ["superadmin", "admin"] },
    { to: "/admin/communications", label: "Notices & announcements", icon: <Megaphone size={18} />, roles: ["superadmin", "admin"] },
    { to: "/admin/bulk-messaging", label: "Bulk SMS / WhatsApp", icon: <Megaphone size={18} />, roles: ["superadmin", "admin"] },
    { to: "/admin/messaging-settings", label: "Messaging Configuration", icon: <Settings2 size={18} />, roles: ["superadmin"] },
    { to: "/admin/promotions", label: "Student Promotion", icon: <ArrowUpRight size={18} />, roles: ["superadmin", "admin"] },
    { to: "/admin/term-comments", label: "Learner Progress", icon: <FileText size={18} />, roles: ["superadmin", "admin"] },
    { to: "/admin/assessments", label: "Assessment Setup", icon: <ClipboardCheck size={18} />, roles: ["superadmin", "admin"] },
    { to: "/admin/class-subjects", label: "Subjects per Department/Class", icon: <BookOpen size={18} />, roles: ["superadmin", "admin"] },
    { to: "/teacher/assignments", label: "Classwork and Homework", icon: <ClipboardList size={18} />, roles: ["superadmin", "admin"] },
    { to: "/teacher/assessment-summary", label: "Tests and Assessment Summary", icon: <BarChart3 size={18} />, roles: ["superadmin", "admin"] },
    { to: "/teacher/exam-grades", label: "Exam/Test Score Entry", icon: <ClipboardCheck size={18} />, roles: ["superadmin", "admin"] },
    { to: "/teacher/gradebook", label: "Learner Gradebook", icon: <BookOpen size={18} />, roles: ["superadmin", "admin"] },
    { to: "/teacher/submissions", label: "Student Submissions", icon: <UploadCloud size={18} />, roles: ["superadmin", "admin"] },
    { to: "/teacher/grades", label: "Assignment Grades", icon: <BookOpen size={18} />, roles: ["superadmin", "admin"] },
    { to: "/admin/report-approval", label: "Report Approval & Locking", icon: <ShieldCheck size={18} />, roles: ["superadmin", "admin"] },
    { to: "/admin/report-publishing", label: "Report Publishing", icon: <FileText size={18} />, roles: ["superadmin", "admin"] },
    { to: "/admin/identity-links", label: "Family Links", icon: <Link2 size={18} />, roles: ["superadmin", "admin"] },
    { to: "/admin/fees", label: "Fee Structures", icon: <DollarSign size={18} />, roles: ["superadmin", "admin"] },
    { to: "/admin/finance", label: "Student Ledger", icon: <DollarSign size={18} />, roles: ["superadmin", "admin"] },
    { to: "/admin/library", label: "Catalogue", icon: <LibraryBig size={18} />, roles: ["superadmin", "admin"] },
    { to: "/admin/library/add", label: "Add a book", icon: <Plus size={18} />, roles: ["superadmin", "admin"] },
    { to: "/admin/library/issue", label: "Issue a book", icon: <ArrowLeftRight size={18} />, roles: ["superadmin", "admin"] },
    { to: "/admin/library/activity", label: "Borrowing activity", icon: <ClipboardList size={18} />, roles: ["superadmin", "admin"] },
  { to: "/admin/staff-finance", label: "Staff Financial Records", icon: <WalletCards size={18} />, roles: ["superadmin", "admin"] },
    { to: "/admin/staff-loan-repayments", label: "Staff Loan Repayments", icon: <WalletCards size={18} />, roles: ["superadmin", "admin"] },
    { to: "/admin/staff-finance-reports", label: "Staff Finance Reports", icon: <FileBarChart2 size={18} />, roles: ["superadmin", "admin"] },
    { to: "/admin/ssnit-report", label: "SSNIT Contribution Report", icon: <FileBarChart2 size={18} />, roles: ["superadmin", "admin"] },
    { to: "/admin/ssnit-remittance", label: "SSNIT Remittance Tracking", icon: <ShieldCheck size={18} />, roles: ["superadmin", "admin"] },
    { to: "/superadmin/users", label: "User Management", icon: <UserCog size={18} />, roles: ["superadmin"] },
    { to: "/superadmin/create-user", label: "Create User", icon: <UserPlus size={18} />, roles: ["superadmin"] },
    { to: "/admin/create-user", label: "Create User", icon: <UserPlus size={18} />, roles: ["admin"] },
    { to: "/superadmin/create-school", label: "Create School", icon: <Building size={18} />, roles: ["superadmin"] },
    { to: "/superadmin/schools", label: "School Management", icon: <Building size={18} />, roles: ["superadmin"] },
    { to: "/superadmin/ai-governance", label: "AI Access Control", icon: <ShieldCheck size={18} />, roles: ["superadmin"] },
    { to: "/admin/reports", label: "Reports", icon: <FileBarChart2 size={18} />, roles: ["superadmin", "admin"] },
    { to: "/admin/institutional-analytics", label: "Institutional Analytics", icon: <BarChart3 size={18} />, roles: ["superadmin", "admin"] },
    { to: "/admin/institutional-ai", label: "AI Institutional Analysis", icon: <Sparkles size={18} />, roles: ["superadmin", "admin"] },
    { to: "/teacher/assignments", label: "Assignments", icon: <ClipboardList size={18} />, roles: ["teacher"] },
    { to: "/teacher/materials", label: "Learning Materials", icon: <BookOpen size={18} />, roles: ["teacher"] },
    { to: "/teacher/assessment-summary", label: "Assessment Summary", icon: <BarChart3 size={18} />, roles: ["teacher"] },
    { to: "/teacher/ai-review", label: "AI Mark Review", icon: <Sparkles size={18} />, roles: ["teacher"] },
    { to: "/teacher/ai-analysis", label: "AI Class Analysis", icon: <Sparkles size={18} />, roles: ["teacher"] },
    { to: "/teacher/submissions", label: "Submissions", icon: <UploadCloud size={18} />, roles: ["teacher"] },
    { to: "/teacher/grades", label: "Grades", icon: <BookOpen size={18} />, roles: ["teacher"] },
    { to: "/teacher/exam-grades", label: "Exam Grades", icon: <ClipboardCheck size={18} />, roles: ["teacher"] },
    { to: "/teacher/gradebook", label: "Learner Gradebook", icon: <BookOpen size={18} />, roles: ["teacher"] },
    { to: "/teacher/grade-summary", label: "Grade Summary", icon: <BarChart3 size={18} />, roles: ["teacher"] },
    { to: "/teacher/attendance", label: "Student Attendance", icon: <Calendar size={18} />, roles: ["teacher"] },
    { to: "/my-attendance", label: "My Attendance", icon: <UserCheck size={18} />, roles: ["superadmin", "admin", "teacher", "staff"] },
    { to: "/teacher/learner-progress", label: "Learner Progress", icon: <FileText size={18} />, roles: ["teacher"] },
    { to: "/teacher/feedback", label: "Feedback", icon: <Send size={18} />, roles: ["teacher"] },
    { to: "/teacher/messages", label: "Messages", icon: <MessageCircle size={18} />, roles: ["teacher"], badge: messageUnreadCount },
    { to: "/admin/messages", label: "Messages", icon: <MessageCircle size={18} />, roles: ["admin", "superadmin"], badge: messageUnreadCount },
    { to: "/student/assignments", label: "Assignments", icon: <FileText size={18} />, roles: ["student"] },
    { to: "/student/materials", label: "Learning Materials", icon: <BookOpen size={18} />, roles: ["student"] },
    { to: "/student/submissions", label: "Submissions", icon: <UploadCloud size={18} />, roles: ["student"] },
    { to: "/student/grades", label: "My Grades", icon: <ClipboardList size={18} />, roles: ["student"] },
    { to: "/student/attendance", label: "My Attendance", icon: <Calendar size={18} />, roles: ["student"] },
    { to: "/student/library", label: "My Library", icon: <LibraryBig size={18} />, roles: ["student"] },
    { to: "/teacher/library", label: "My Library", icon: <LibraryBig size={18} />, roles: ["teacher"] },
    { to: "/staff/library", label: "My Library", icon: <LibraryBig size={18} />, roles: ["staff"] },
    { to: "/parent/performance", label: "Performance", icon: <BarChart3 size={18} />, roles: ["parent"] },
    { to: "/parent/attendance", label: "Attendance", icon: <Calendar size={18} />, roles: ["parent"] },
    { to: "/parent/reports", label: "Reports", icon: <FileText size={18} />, roles: ["parent"] },
    { to: "/notifications", label: "Notifications", icon: <Bell size={18} />, roles: ["superadmin", "admin", "teacher", "student", "parent", "staff"], badge: notificationUnreadCount },
    { to: "/notification-preferences", label: "Delivery Preferences", icon: <Bell size={18} />, roles: ["superadmin", "admin", "teacher", "student", "parent", "staff"] },
    { to: "/parent/messages", label: "Messages", icon: <MessageCircle size={18} />, roles: ["parent"], badge: messageUnreadCount },
    { to: "/parent/fees", label: "Fees", icon: <DollarSign size={18} />, roles: ["parent"] },
    { to: "/staff/messages", label: "Communication", icon: <MessageCircle size={18} />, roles: ["staff"], badge: messageUnreadCount },
    { to: "/staff/finance", label: "My Financial Records", icon: <WalletCards size={18} />, roles: ["staff"] },
    { to: "/staff/payslips", label: "My Payslips", icon: <ReceiptText size={18} />, roles: ["staff"] },
    { to: "/announcements", label: "Announcements", icon: <Bell size={18} />, roles: ["superadmin", "admin", "teacher", "student", "parent", "staff"] },
    { to: "/calendar", label: "Calendar", icon: <Calendar size={18} />, roles: ["superadmin", "admin", "teacher", "student", "parent", "staff"] },
  ];

  const visibleItems = navItems.filter((item) => role && item.roles.includes(role));
  const displayName = user?.displayName || user?.email || "User";
  const headerDisplayName = (() => {
    const name = displayName.trim();
    if (!name || name.includes("@")) return name;
    const firstName = name.split(/\s+/)[0];
    return name.split(/\s+/).length > 1 ? `${firstName}...` : firstName;
  })();
  // The header bell is the global notification entry point for every role.
  // Role-specific conversations remain available from the Messages sidebar item.
  const communicationsPath = "/notifications";

  const renderNavItems = (items: NavItem[]) => items.map((item) => (
    <NavLink
      key={`${item.to}-${item.label}`}
      to={item.to}
      end
      title={item.label}
      aria-label={item.label}
      onClick={() => setMobileOpen(false)}
      className={({ isActive }) =>
          `flex items-center gap-3 rounded-lg px-3 py-2.5 text-base transition ${desktopCollapsed ? "md:justify-center" : ""} ${
          isActive ? "bg-blue-600 font-semibold text-white shadow-sm" : "text-slate-300 hover:bg-slate-700 hover:text-white"
        }`
      }
    >
      {item.icon}
      <span className={`flex-1 ${desktopCollapsed ? "md:hidden" : ""}`}>{item.label}</span>
      {!!item.badge && <span className={`animate-pulse rounded-full bg-red-600 px-2 py-0.5 text-xs font-bold text-white shadow-sm shadow-red-300 ${desktopCollapsed ? "md:hidden" : ""}`}>{item.badge}</span>}
    </NavLink>
  ));

  const renderAdminGroup = (key: string, label: string, icon: React.ReactNode, items: NavItem[]) => {
    const routeIsActive = items.some(item => location.pathname === item.to || location.pathname.startsWith(`${item.to}/`));
    // A collapsed desktop sidebar must remain compact after navigation. The
    // active group is highlighted, but its submenu only opens when the sidebar
    // is expanded so the remaining section icons stay visible.
    const expanded = !desktopCollapsed && !collapsedAdminGroups.has(key) && (openAdminGroup === key || routeIsActive);
    const selected = routeIsActive || openAdminGroup === key;
    return (
    <div className="space-y-1" key={key}>
      <button type="button" title={desktopCollapsed ? `${label} - open` : undefined} aria-label={label} aria-expanded={expanded} onClick={() => { if (desktopCollapsed && items[0]) { navigate(items[0].to); return; } if (expanded) { setCollapsedAdminGroups(current => new Set(current).add(key)); setOpenAdminGroup(null); } else { setCollapsedAdminGroups(current => { const next = new Set(current); next.delete(key); return next; }); setOpenAdminGroup(key); } }} className={`sidebar-group-button flex w-full items-center gap-3 rounded-xl border px-3 py-2.5 text-left text-base font-semibold transition ${desktopCollapsed ? "md:justify-center" : ""} ${selected ? "border-blue-400/70 bg-blue-600 text-white shadow-sm" : "border-slate-500/60 bg-slate-700/60 text-slate-100 hover:border-slate-400 hover:bg-slate-600/80"}`}>
        <span className={selected ? "text-white" : "text-blue-400"}>{icon}</span><span className={`flex-1 ${desktopCollapsed ? "md:hidden" : ""}`}>{label}</span><ChevronDown className={`transition-transform ${expanded ? "rotate-180" : ""} ${desktopCollapsed ? "md:hidden" : ""}`} size={16} />
      </button>
      {expanded && <div className="ml-2 space-y-1 border-l border-slate-600 pl-2">{renderNavItems(items)}</div>}
    </div>
    );
  };

  const handleLogout = async () => {
    await logout();
    navigate("/login");
  };

  const sidebar = (
    <div className="flex h-full flex-col bg-slate-700 text-white">
      <nav className="flex-1 space-y-1 overflow-y-auto p-3">
        <NavLink
          to="/"
          end
          title="Dashboard"
          aria-label="Dashboard"
          onClick={() => setMobileOpen(false)}
          className={({ isActive }) =>
            `flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm transition ${desktopCollapsed ? "md:justify-center" : ""} ${
              isActive ? "bg-blue-600 font-semibold text-white shadow-sm" : "text-slate-300 hover:bg-slate-700 hover:text-white"
            }`
          }
        >
          <Home size={18} />
          <span className={desktopCollapsed ? "md:hidden" : ""}>Dashboard</span>
        </NavLink>

        {role === "admin" || role === "superadmin" ? <>
          {renderAdminGroup("people", "People & identity", <Users size={18} />, visibleItems.filter(item => ["Students", "Create Student", "Parents", "Staff", "Create Staff", "Signup Requests", "User Management", "Create User", "Family Links", "Graduated / Archive", "Graduation Archive"].includes(item.label)))}
          {role === "superadmin" && renderAdminGroup("platform", "Platform administration", <Building size={18} />, visibleItems.filter(item => ["Create School", "School Management"].includes(item.label)))}
          {renderAdminGroup("setup", "School setup", <GraduationCap size={18} />, visibleItems.filter(item => ["Departments", "School branding", "Academic Years and Terms", "Classes", "Streams", "Grading Configuration", "Assessment Setup", "Subjects per Department/Class"].includes(item.label)))}
          {renderAdminGroup("technical", "SHTS / NVTI operations", <Wrench size={18} />, visibleItems.filter(item => item.label.startsWith("SHTS & NVTI") || item.label === "Apprenticeship Management"))}
          {renderAdminGroup("communications", "Communications", <Megaphone size={18} />, visibleItems.filter(item => ["Notices & announcements", "Bulk SMS / WhatsApp", "Messaging Configuration", "Activity Logs"].includes(item.label)))}
          {renderAdminGroup("learning", "Teaching & learning", <BookOpen size={18} />, visibleItems.filter(item => ["Student Promotion", "Learner Progress", "Classwork and Homework", "Tests and Assessment Summary", "Exam/Test Score Entry", "Learner Gradebook", "Student Submissions", "Assignment Grades", "Report Approval & Locking", "Report Publishing"].includes(item.label)))}
          {renderAdminGroup("reports", "Reports & insights", <BarChart3 size={18} />, visibleItems.filter(item => ["Reports", "Institutional Analytics", "Student Rankings", "Staff Finance Reports", "SSNIT Contribution Report", "SSNIT Remittance Tracking"].includes(item.label)))}
          {renderAdminGroup("attendance", "Attendance", <CalendarCheck2 size={18} />, visibleItems.filter(item => ["Student Attendance", "Staff Attendance", "Attendance Administration"].includes(item.label)))}
          {renderAdminGroup("library", "School Library", <LibraryBig size={18} />, visibleItems.filter(item => ["Catalogue", "Add a book", "Issue a book", "Borrowing activity"].includes(item.label)))}
          {renderAdminGroup("operations", "Finance & operations", <WalletCards size={18} />, visibleItems.filter(item => ["Payment Intents", "Fee Structures", "Student Ledger", "Staff Financial Records", "Staff Loan Repayments"].includes(item.label)))}
          {renderAdminGroup("ai", "AI tools", <Sparkles size={18} />, visibleItems.filter(item => ["AI Grading Audit", "AI Usage Settings", "AI Usage Report", "AI Cost Controls", "AI Budget Alerts", "AI Monthly Costs"].includes(item.label)))}
        </> : renderNavItems(visibleItems)}
      </nav>

      <div className="space-y-1 border-t border-slate-700 p-3">
        <button
          type="button"
          title={desktopCollapsed ? "Expand sidebar" : "Collapse sidebar"}
          onClick={() => setDesktopCollapsed((value) => !value)}
          className="hidden w-full items-center gap-3 rounded-md px-3 py-2 text-sm text-slate-300 hover:bg-slate-700 md:flex"
        >
          <ChevronLeft className={desktopCollapsed ? "rotate-180" : ""} size={18} />
          <span className={desktopCollapsed ? "md:hidden" : ""}>Collapse</span>
        </button>
        <button
          type="button"
          onClick={handleLogout}
          title="Logout"
          className="flex w-full items-center gap-3 rounded-md px-3 py-2 text-sm text-red-300 hover:bg-red-950/40"
        >
          <LogOut size={18} />
          <span className={desktopCollapsed ? "md:hidden" : ""}>Logout</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex h-screen flex-col bg-[#eef3f8]">
      {mobileOpen && (
        <button
          type="button"
          aria-label="Close menu"
          onClick={() => setMobileOpen(false)}
          className="fixed inset-0 z-30 bg-slate-900/40 md:hidden"
        />
      )}
      <header className="fixed inset-x-0 top-0 z-50 flex h-16 shrink-0 items-center justify-between border-b border-blue-800 bg-blue-700 px-4 text-white shadow-lg backdrop-blur sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              title="Open menu"
              onClick={() => setMobileOpen(true)}
              className="rounded-md p-2 text-slate-200 hover:bg-slate-800 md:hidden"
            >
              <Menu size={20} />
            </button>
            <div className="flex min-w-0 items-center gap-2">
              {tenantLogoUrl && <img src={tenantLogoUrl} alt="Tenant school logo" className="h-11 w-11 shrink-0 rounded-lg bg-white object-contain p-0.5" />}
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-slate-200">{tenantName || "School workspace"} • {tenantCode || "Tenant"}</p>
                <p className="truncate text-[11px] text-slate-300">{roleTitles[role || ""] || "Dashboard"}</p>
              </div>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <button
              type="button"
              title={unreadCount > 0 ? `${unreadCount} unread communication${unreadCount === 1 ? "" : "s"}` : "Notifications"}
              aria-label={unreadCount > 0 ? `${unreadCount} unread communication${unreadCount === 1 ? "" : "s"}` : "Notifications"}
              onClick={() => navigate(communicationsPath)}
              className={`relative rounded-full p-2 transition hover:bg-white/20 focus:outline-none focus:ring-2 focus:ring-white/80 ${unreadCount > 0 ? "animate-pulse text-yellow-300" : "text-white"}`}
            >
              <Bell size={21} />
              {unreadCount > 0 && <>
                <span aria-hidden="true" className="absolute right-0 top-0 h-3 w-3 animate-ping rounded-full bg-red-400 opacity-75" />
                <span className="absolute -right-1 -top-1 min-w-5 rounded-full bg-red-600 px-1 text-center text-[10px] font-bold leading-5 text-white shadow-sm shadow-red-300">{unreadCount > 99 ? "99+" : unreadCount}</span>
              </>}
            </button>
            <div className="min-w-0 text-right">
            <p className="max-w-24 truncate text-sm font-medium text-white md:hidden" title={displayName}>{headerDisplayName}</p>
            <p className="hidden truncate text-sm font-medium text-white md:block" title={displayName}>{displayName}</p>
            <p className="truncate text-xs capitalize text-slate-300">{role || "user"}</p>
            </div>
          </div>
      </header>

      <div className="flex min-h-0 min-w-0 flex-1 pt-16">
        <aside
          className={`fixed inset-x-0 top-16 bottom-0 z-40 w-72 border-r border-slate-700 transition-transform duration-200 md:relative md:inset-auto md:translate-x-0 ${
            mobileOpen ? "translate-x-0" : "-translate-x-full"
          } ${desktopCollapsed ? "md:w-20" : "md:w-64"}`}
        >
          {sidebar}
        </aside>

        <main className={`app-main min-w-0 flex-1 overflow-auto bg-[#eef3f8] p-4 sm:p-6 lg:p-8 ${desktopCollapsed ? "app-main-expanded" : ""}`}>
          <Outlet />
          <footer className="global-app-footer mt-8">
            <p className="global-app-footer-school">{tenantName || "School workspace"} <span aria-hidden="true">·</span> All rights reserved.</p>
            <p className="global-app-footer-powered">Powered by <strong>ASTEM Software Lab</strong>.</p>
          </footer>
        </main>
      </div>
    </div>
  );
};

export default SharedLayout;
