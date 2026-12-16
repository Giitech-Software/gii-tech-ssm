import { collection, getDocs, query, where, type Timestamp } from "firebase/firestore";
import { db } from "../firebaseConfig";
import { TENANT_ID } from "../config/tenant";

export type NotificationCategory = "announcement" | "alert" | "info";
export interface WorkflowNotification { id: string; title: string; message: string; category: NotificationCategory; target?: string; recipientUserId?: string; recipientRoles?: string[]; route?: string; workflow?: string; active?: boolean; read?: boolean; readBy?: string[]; createdAt?: Timestamp | string; updatedAt?: Timestamp | string; sourceAnnouncementId?: string; }
interface NotificationAudience { userId: string; role: string; studentIds?: string[]; unreadOnly?: boolean; }
const chunks = (values: string[], size = 10) => Array.from({ length: Math.ceil(values.length / size) }, (_, index) => values.slice(index * size, index * size + size));
function toMillis(value?: Timestamp | string): number { if (!value) return 0; return typeof value === "string" ? new Date(value).getTime() : value.toMillis(); }
export async function fetchNotificationsForUser({ userId, role, studentIds = [], unreadOnly = false }: NotificationAudience): Promise<WorkflowNotification[]> {
  const targetValues = [...new Set(["all", ...studentIds].filter(Boolean))]; const base = collection(db, "notifications");
  const snapshots = await Promise.all([getDocs(query(base, where("tenantId", "==", TENANT_ID), where("recipientUserId", "==", userId))), getDocs(query(base, where("tenantId", "==", TENANT_ID), where("recipientRoles", "array-contains", role))), ...chunks(targetValues).map(targets => getDocs(query(base, where("tenantId", "==", TENANT_ID), where("target", "in", targets))))]);
  const audiences = role === "admin" || role === "superadmin" ? ["all", "admin"] : ["all", role]; const announcementIds = new Set<string>();
  try { const snapshot = await getDocs(query(collection(db, "schoolAnnouncements"), where("tenantId", "==", TENANT_ID), where("published", "==", true), where("audience", "in", audiences))); snapshot.docs.forEach(item => announcementIds.add(item.id)); } catch (error) { console.warn("Unable to verify legacy announcement links:", error); }
  try { const snapshot = await getDocs(query(collection(db, "schoolAnnouncements"), where("tenantId", "==", TENANT_ID), where("published", "==", true), where("audiences", "array-contains-any", ["all", role]))); snapshot.docs.forEach(item => announcementIds.add(item.id)); } catch (error) { console.warn("Unable to verify multi-audience announcement links:", error); }
  let locallyRead = new Set<string>(); try { if (unreadOnly) locallyRead = new Set<string>(JSON.parse(localStorage.getItem(`giitech:notifications-read:${userId}`) || "[]")); } catch { locallyRead = new Set<string>(); }
  const notifications = new Map<string, WorkflowNotification>(); snapshots.forEach(snapshot => snapshot.docs.forEach(item => { const notification = { id: item.id, ...item.data() } as WorkflowNotification; const alreadyRead = notification.read === true || (Array.isArray(notification.readBy) && notification.readBy.includes(userId)); const linked = !notification.sourceAnnouncementId || announcementIds.has(String(notification.sourceAnnouncementId)); if (notification.active !== false && (!unreadOnly || (notification.category === "alert" || (!alreadyRead && !locallyRead.has(notification.id)))) && linked) notifications.set(notification.id, notification); }));
  return [...notifications.values()].sort((a, b) => toMillis(b.updatedAt || b.createdAt) - toMillis(a.updatedAt || a.createdAt));
}
