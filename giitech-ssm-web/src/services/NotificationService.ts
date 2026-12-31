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
  // These are independent audience indexes. One unavailable/unsupported query
  // must not hide the records returned by the other indexes.
  const results = await Promise.allSettled([getDocs(query(base, where("tenantId", "==", TENANT_ID), where("recipientUserId", "==", userId))), getDocs(query(base, where("tenantId", "==", TENANT_ID), where("recipientRoles", "array-contains", role))), ...chunks(targetValues).map(targets => getDocs(query(base, where("tenantId", "==", TENANT_ID), where("target", "in", targets))))]);
  const snapshots = results.flatMap((result) => result.status === "fulfilled" ? [result.value] : []);
  results.filter((result) => result.status === "rejected").forEach((result) => console.warn("Unable to load one notification audience:", result.reason));
  let locallyRead = new Set<string>(); try { if (unreadOnly) locallyRead = new Set<string>(JSON.parse(localStorage.getItem(`giitech:notifications-read:${userId}`) || "[]")); } catch { locallyRead = new Set<string>(); }
  const notifications = new Map<string, WorkflowNotification>(); snapshots.forEach(snapshot => snapshot.docs.forEach(item => { const notification = { id: item.id, ...item.data() } as WorkflowNotification; const alreadyRead = notification.read === true || (Array.isArray(notification.readBy) && notification.readBy.includes(userId)); if (notification.active !== false && (!unreadOnly || (notification.category === "alert" || (!alreadyRead && !locallyRead.has(notification.id))))) notifications.set(notification.id, notification); }));
  return [...notifications.values()].sort((a, b) => toMillis(b.updatedAt || b.createdAt) - toMillis(a.updatedAt || a.createdAt));
}
