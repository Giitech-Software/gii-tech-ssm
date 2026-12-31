import { useEffect, useState } from "react";
import { AlertTriangle, Bell, Info } from "lucide-react";
import { Link, useSearchParams } from "react-router-dom";
import { arrayUnion, doc, updateDoc } from "firebase/firestore";
import { useAuth } from "../../contexts/AuthContext";
import { fetchStudentProfileByUserId } from "../../services/AcademicRecordService";
import { fetchNotificationsForUser, type WorkflowNotification } from "../../services/NotificationService";
import { getParentProfileByUserId } from "../../services/ParentService";
import { db } from "../../firebaseConfig";

export default function NotificationsPage() {
  const { user, role } = useAuth();
  const [searchParams] = useSearchParams();
  const [notifications, setNotifications] = useState<WorkflowNotification[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [expanded, setExpanded] = useState<Set<string>>(new Set());

  useEffect(() => {
    if (!user || !role) return;
    const load = async () => {
      setLoading(true); setError("");
      try {
        const studentIds = role === "parent"
          ? (await getParentProfileByUserId(user.uid))?.studentIds || []
          : role === "student" ? [(await fetchStudentProfileByUserId(user.uid))?.studentId || ""] : [];
        const records = await fetchNotificationsForUser({ userId: user.uid, role, studentIds });
        setNotifications(records);
        const requestedId = searchParams.get("notification");
        setExpanded(requestedId && records.some((item) => item.id === requestedId) ? new Set([requestedId]) : records.length ? new Set([records[0].id]) : new Set());
        const readKey = `giitech:notifications-read:${user.uid}`;
        let alreadyRead = new Set<string>();
        try { alreadyRead = new Set<string>(JSON.parse(localStorage.getItem(readKey) || "[]")); } catch { alreadyRead = new Set<string>(); }
        records.forEach((item) => alreadyRead.add(item.id));
        localStorage.setItem(readKey, JSON.stringify([...alreadyRead]));
        window.dispatchEvent(new Event("giitech:notifications-read"));
        await Promise.all(records.filter((item) => item.active !== false && item.read !== true && !(Array.isArray(item.readBy) && item.readBy.includes(user.uid))).map((item) => updateDoc(doc(db, "notifications", item.id), { readBy: arrayUnion(user.uid) }))).catch((markReadError) => console.warn("Unable to mark notifications as read:", markReadError));
      } catch (loadError) { console.error(loadError); setError("Unable to load notifications."); }
      finally { setLoading(false); }
    };
    void load();
  }, [role, searchParams, user]);

  return <div className="notifications-page space-y-5">
    <div><p className="eyebrow">Workspace updates</p><h1 className="mt-1 text-3xl font-black tracking-tight text-dark">Notifications</h1><p className="mt-1 text-sm text-slate-500">Active workflow alerts and school updates for your role.</p></div>
    {error && <p className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
    <section className="notifications-content-card space-y-0">
      {loading && <p className="p-6 text-center text-sm text-slate-500">Loading notifications...</p>}
      {!loading && notifications.map((item) => {
        const isExpanded = expanded.has(item.id);
        const toggle = () => setExpanded((current) => { const next = new Set(current); if (next.has(item.id)) next.delete(item.id); else next.add(item.id); return next; });
        return <article key={item.id} className="notification-card w-full overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm last:mb-0"><div className="flex items-center gap-3 px-4 pb-1 pt-3 sm:px-5 sm:pt-4"><span className="shrink-0 text-slate-600">{item.category === "alert" ? <AlertTriangle size={18} /> : item.category === "info" ? <Info size={18} /> : <Bell size={18} />}</span><h2 className="min-w-0 flex-1 break-words text-sm font-bold text-slate-950 sm:text-base">{item.title}</h2></div><button type="button" onClick={toggle} aria-expanded={isExpanded} className="notification-message-panel block w-full overflow-hidden rounded-none bg-slate-50 px-4 pb-4 pt-1 text-left transition hover:bg-slate-100 sm:px-5"><p className="whitespace-pre-line break-words text-sm font-medium leading-6 text-slate-800">{item.message}</p></button><div className="flex flex-wrap items-center gap-3 px-4 py-3 sm:px-5"><button type="button" onClick={toggle} className="text-sm font-semibold text-blue-700 underline underline-offset-2">{isExpanded ? "Show less" : "Expand message"}</button>{item.route && item.route !== "/notifications" && <Link className="text-sm font-semibold text-blue-700 underline decoration-blue-300 underline-offset-2 hover:text-blue-900" to={item.route}>Open workflow</Link>}</div></article>;
      })}
      {!loading && !notifications.length && <p className="notifications-empty-state p-6 text-center text-sm text-slate-500">No active notifications.</p>}
    </section>
  </div>;
}
