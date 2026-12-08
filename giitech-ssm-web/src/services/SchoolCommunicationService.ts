import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDocs,
  getDoc,
  query,
  serverTimestamp,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from "firebase/firestore";
import { db } from "../firebaseConfig";
import { TENANT_ID } from "../config/tenant";

export type Audience = "all" | "admin" | "teacher" | "student" | "parent" | "staff";
export type AnnouncementCategory = "announcement" | "alert" | "info";
export type CalendarEventType = "academic" | "exam" | "holiday" | "meeting" | "activity";

export interface SchoolAnnouncement {
  id: string;
  title: string;
  message: string;
  audience: Audience;
  audiences?: Audience[];
  category: AnnouncementCategory;
  published: boolean;
  createdBy?: string;
  createdAt?: Timestamp | string;
  updatedAt?: Timestamp | string;
}

export interface CalendarEvent {
  id: string;
  title: string;
  description?: string;
  eventType: CalendarEventType;
  audience: Audience;
  startDate: string;
  endDate?: string;
  location?: string;
  createdBy?: string;
  createdAt?: Timestamp | string;
  updatedAt?: Timestamp | string;
}

export type NewAnnouncement = Omit<SchoolAnnouncement, "id" | "createdAt" | "updatedAt">;
export type NewCalendarEvent = Omit<CalendarEvent, "id" | "createdAt" | "updatedAt">;

const byCreatedAt = <T extends { createdAt?: Timestamp | string }>(left: T, right: T) => {
  const dateOf = (value?: Timestamp | string) => value instanceof Timestamp ? value.toMillis() : new Date(value || 0).getTime();
  return dateOf(right.createdAt) - dateOf(left.createdAt);
};

export async function fetchAnnouncements(role?: string, includeDrafts = false): Promise<SchoolAnnouncement[]> {
  const announcements = collection(db, "schoolAnnouncements");
  const announcementQuery = includeDrafts
    ? query(announcements, where("tenantId", "==", TENANT_ID))
    : role
      ? query(announcements, where("tenantId", "==", TENANT_ID), where("published", "==", true), where("audience", "in", ["all", role]))
      : query(announcements, where("tenantId", "==", TENANT_ID), where("published", "==", true));
  const snapshot = await getDocs(announcementQuery);
  const audienceSnapshot = role && !includeDrafts
    ? await getDocs(query(announcements, where("tenantId", "==", TENANT_ID), where("published", "==", true), where("audiences", "array-contains-any", ["all", role])))
    : null;
  const records = new Map<string, SchoolAnnouncement>();
  [...snapshot.docs, ...(audienceSnapshot?.docs || [])].forEach((item) => records.set(item.id, { id: item.id, ...item.data() } as SchoolAnnouncement));
  return [...records.values()]
    .filter((item) => includeDrafts || item.published)
    .filter((item) => !role || (item.audiences || [item.audience]).includes("all") || (item.audiences || [item.audience]).includes(role as Audience))
    .sort(byCreatedAt);
}

export async function createAnnouncement(data: NewAnnouncement) {
  const createdAt = serverTimestamp();
  const audiences = data.audiences?.length ? data.audiences : [data.audience];
  const announcement = await addDoc(collection(db, "schoolAnnouncements"), { ...data, audience: audiences[0], audiences, tenantId: TENANT_ID, createdAt });
  if (data.published) {
    const notification = {
      tenantId: TENANT_ID,
      title: data.title.trim(),
      message: data.message.trim(),
      category: data.category,
      recipientRoles: audiences.includes("all") ? ["superadmin", "admin", "teacher", "student", "parent", "staff"] : audiences,
      route: "/notifications",
      active: true,
      read: false,
      sourceAnnouncementId: announcement.id,
      createdAt,
    };
    const sender = data.createdBy ? (await getDoc(doc(db, "users", data.createdBy))).data() : null;
    if (String(sender?.role || "").toLowerCase() === "superadmin") {
      const allUsers = await getDocs(collection(db, "users"));
      const selectedRoles = new Set(audiences.map((audience) => audience.toLowerCase()));
      const recipients = allUsers.docs.filter((item) => {
        const userRole = String(item.data().role || "").toLowerCase();
        return userRole === "admin" || selectedRoles.has("all") || selectedRoles.has(userRole);
      });
      const batch = writeBatch(db);
      recipients.forEach((recipient) => batch.set(doc(collection(db, "notifications")), {
        ...notification,
        tenantId: String(recipient.data().tenantId || TENANT_ID),
        recipientUserId: recipient.id,
        recipientRoles: [],
      }));
      await batch.commit();
    } else {
      await addDoc(collection(db, "notifications"), { ...notification, ...(audiences.includes("all") ? { target: "all" } : {}) });
    }
  }
  return announcement;
}

export async function updateAnnouncement(id: string, data: Partial<NewAnnouncement>) {
  await updateDoc(doc(db, "schoolAnnouncements", id), { ...data, updatedAt: serverTimestamp() });
  const linkedNotifications = await getDocs(query(
    collection(db, "notifications"),
    where("tenantId", "==", TENANT_ID),
    where("sourceAnnouncementId", "==", id),
  ));
  const notificationUpdates: Record<string, unknown> = {};
  if (typeof data.title === "string") notificationUpdates.title = data.title.trim();
  if (typeof data.message === "string") notificationUpdates.message = data.message.trim();
  if (typeof data.category === "string") notificationUpdates.category = data.category;
  if (typeof data.published === "boolean") notificationUpdates.active = data.published;
  if (data.audiences?.length || data.audience) {
    const audiences = data.audiences?.length ? data.audiences : [data.audience as Audience];
    notificationUpdates.recipientRoles = audiences.includes("all") ? ["superadmin", "admin", "teacher", "student", "parent", "staff"] : audiences;
  }
  if (Object.keys(notificationUpdates).length) {
    await Promise.all(linkedNotifications.docs.map((item) => updateDoc(item.ref, { ...notificationUpdates, updatedAt: serverTimestamp() })));
  }
}

export async function deleteAnnouncement(id: string) {
  await deleteDoc(doc(db, "schoolAnnouncements", id));
  const linkedNotifications = await getDocs(query(collection(db, "notifications"), where("sourceAnnouncementId", "==", id)));
  await Promise.all(linkedNotifications.docs.map((item) => deleteDoc(item.ref)));
}

export async function fetchCalendarEvents(role?: string): Promise<CalendarEvent[]> {
  const events = collection(db, "calendarEvents");
  const eventQuery = role ? query(events, where("audience", "in", ["all", role])) : events;
  const snapshot = await getDocs(eventQuery);
  return snapshot.docs
    .map((item) => ({ id: item.id, ...item.data() }) as CalendarEvent)
    .filter((item) => !role || item.audience === "all" || item.audience === role)
    .sort((left, right) => left.startDate.localeCompare(right.startDate));
}

export async function createCalendarEvent(data: NewCalendarEvent) {
  const createdAt = serverTimestamp();
  const event = await addDoc(collection(db, "calendarEvents"), { ...data, createdAt });
  const notification = {
    tenantId: TENANT_ID,
    title: `${data.eventType.charAt(0).toUpperCase()}${data.eventType.slice(1)}: ${data.title.trim()}`,
    message: `${data.startDate}${data.endDate ? ` - ${data.endDate}` : ""}${data.location ? ` · ${data.location}` : ""}${data.description ? ` · ${data.description.trim()}` : ""}`,
    category: "announcement",
    recipientRoles: data.audience === "all" ? ["superadmin", "admin", "teacher", "student", "parent", "staff"] : [data.audience],
    route: "/calendar",
    active: true,
    read: false,
    sourceCalendarEventId: event.id,
    createdAt,
  };
  const sender = data.createdBy ? (await getDoc(doc(db, "users", data.createdBy))).data() : null;
  if (String(sender?.role || "").toLowerCase() === "superadmin") {
    const users = await getDocs(collection(db, "users"));
    const selectedRoles = new Set(["admin", ...(data.audience === "all" ? ["superadmin", "teacher", "student", "parent", "staff"] : [data.audience])]);
    const batch = writeBatch(db);
    users.docs.filter((item) => selectedRoles.has(String(item.data().role || "").toLowerCase())).forEach((item) => batch.set(doc(collection(db, "notifications")), { ...notification, tenantId: String(item.data().tenantId || TENANT_ID), recipientUserId: item.id, recipientRoles: [] }));
    await batch.commit();
  } else {
    await addDoc(collection(db, "notifications"), { ...notification, ...(data.audience === "all" ? { target: "all" } : {}) });
  }
  return event;
}

export async function updateCalendarEvent(id: string, data: Partial<NewCalendarEvent>) {
  await updateDoc(doc(db, "calendarEvents", id), { ...data, updatedAt: serverTimestamp() });
  const linked = await getDocs(query(collection(db, "notifications"), where("sourceCalendarEventId", "==", id)));
  if (!linked.empty) {
    const updates: { updatedAt: ReturnType<typeof serverTimestamp>; title?: string; message?: string } = { updatedAt: serverTimestamp() };
    if (data.title || data.eventType) updates.title = `${(data.eventType || "academic").charAt(0).toUpperCase()}${(data.eventType || "academic").slice(1)}: ${data.title || "Calendar event"}`;
    if (data.description || data.startDate || data.endDate || data.location) updates.message = `${data.startDate || ""}${data.endDate ? ` - ${data.endDate}` : ""}${data.location ? ` · ${data.location}` : ""}${data.description ? ` · ${data.description.trim()}` : ""}`;
    await Promise.all(linked.docs.map((item) => updateDoc(item.ref, updates)));
  }
}

export async function deleteCalendarEvent(id: string) {
  await deleteDoc(doc(db, "calendarEvents", id));
  const linked = await getDocs(query(collection(db, "notifications"), where("sourceCalendarEventId", "==", id)));
  await Promise.all(linked.docs.map((item) => deleteDoc(item.ref)));
}
