import { useEffect, useMemo, useState } from "react";
import { Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { collection, getDocs, query, where } from "firebase/firestore";
import { AdminPageShell } from "../../src/components/AdminPageShell";
import { useAuth } from "../../src/contexts/AuthContext";
import { useSync } from "../../src/contexts/SyncContext";
import { db } from "../../src/firebaseConfig";
import { DEFAULT_COUNTRY_CODE, TENANT_ID } from "../../src/config/tenant";

type Audience = "parents" | "teachingStaff" | "nonTeachingStaff" | "allStaff";
type Recipient = {
  id: string;
  userId: string;
  name: string;
  phone: string;
  role: string;
  departmentId: string;
  category: string;
};
const normalize = (value: string) => {
  const compact = value.trim().replace(/[\s().-]/g, "");
  const number = compact.startsWith("0")
    ? DEFAULT_COUNTRY_CODE + compact.slice(1)
    : compact;
  return /^\+[1-9]\d{7,14}$/.test(number) ? number : "";
};
const category = (value: string) =>
  /pre|nursery|kg/i.test(value)
    ? "Preschool"
    : /primary|basic/i.test(value)
      ? "Primary"
      : /jhs|junior/i.test(value)
        ? "JHS"
        : /shs|senior/i.test(value)
          ? "SHS"
          : "Other";

export default function BulkMessagingPage() {
  const { user } = useAuth();
  const { queueWrite } = useSync();
  const [sendSms, setSendSms] = useState(true),
    [sendWhatsApp, setSendWhatsApp] = useState(false),
    [sendInApp, setSendInApp] = useState(false);
  const [audience, setAudience] = useState<Audience>("parents"),
    [group, setGroup] = useState("All parents"),
    [department, setDepartment] = useState(""),
    [message, setMessage] = useState(""),
    [rows, setRows] = useState<Recipient[]>([]),
    [selected, setSelected] = useState<string[]>([]),
    [feedback, setFeedback] = useState("");
  useEffect(() => {
    void (async () => {
      const [parents, students, classes, teachers, staff, users] = await Promise.all(
        ["parents", "students", "classes", "teachers", "staff", "users"].map((name) =>
          getDocs(
            query(collection(db, name), where("tenantId", "==", TENANT_ID)),
          ),
        ),
      );
      const userByProfile = new Map<string, string>();
      users.docs.forEach((item) => {
        const data = item.data();
        [item.id, String(data.id || ""), String(data.profileId || ""), String(data.email || ""), String(data.loginEmail || "")]
          .filter(Boolean)
          .forEach((key) => userByProfile.set(key.toLowerCase(), item.id));
      });
      const classNames = new Map(
        classes.docs.map((item) => [
          item.id,
          String(item.data().name || item.id),
        ]),
      );
      const groups = new Map(
        students.docs.map((item) => [
          item.id,
          category(
            `${item.data().className || ""} ${classNames.get(String(item.data().classId || "")) || ""}`,
          ),
        ]),
      );
      const out: Recipient[] = [];
      parents.docs.forEach((item) => {
        const data = item.data(),
          phone = normalize(
            String(data.phone || data.mobile || data.phoneNumber || ""),
          ),
          profileKey = String(data.userId || data.uid || data.email || data.loginEmail || item.id),
          userId = userByProfile.get(profileKey.toLowerCase()) || profileKey;
        if (phone) {
          const ids = Array.isArray(data.studentIds)
            ? data.studentIds.map(String)
            : data.studentId
              ? [String(data.studentId)]
              : [];
          out.push({
            id: item.id,
            userId,
            name: String(
              data.displayName || data.name || data.email || item.id,
            ),
            phone,
            role: "Parent",
            departmentId: "",
            category: groups.get(ids[0]) || "Other",
          });
        }
      });
      [...teachers.docs, ...staff.docs].forEach((item) => {
        const data = item.data(),
          phone = normalize(
            String(data.phone || data.mobile || data.phoneNumber || ""),
          ),
          profileKey = String(data.userId || data.uid || data.email || data.loginEmail || item.id),
          userId = userByProfile.get(profileKey.toLowerCase()) || profileKey;
        if (phone)
          out.push({
            id: item.id,
            userId,
            name: String(
              data.displayName || data.name || data.email || item.id,
            ),
            phone,
            role: String(data.role || "Staff"),
            departmentId: String(data.departmentId || data.department || ""),
            category: "",
          });
      });
      setRows(out);
      setSelected(out.map((item) => item.id));
    })().catch(() => setRows([]));
  }, []);
  const visible = useMemo(
    () =>
      rows.filter((item) =>
        audience === "parents"
          ? item.role === "Parent" &&
            (group === "All parents" || item.category === group)
          : item.role !== "Parent" &&
            (audience === "allStaff" ||
              (audience === "teachingStaff"
                ? /teach/i.test(item.role)
                : !/teach/i.test(item.role))) &&
            (!department ||
              (department === "__unassigned"
                ? !item.departmentId
                : item.departmentId === department)),
      ),
    [audience, department, group, rows],
  );
  const toggle = (id: string) =>
    setSelected((value) =>
      value.includes(id) ? value.filter((item) => item !== id) : [...value, id],
    );
  const send = async () => {
    const chosen = visible.filter((item) => selected.includes(item.id));
    if (!message.trim()) return setFeedback("Enter a message first.");
    if (!chosen.length) return setFeedback("Select at least one recipient.");
    if (sendSms === sendWhatsApp)
      return setFeedback("Select exactly one phone channel: SMS or WhatsApp.");
    await queueWrite({
      path: `bulkMessages/${Date.now()}`,
      type: "set",
      merge: false,
      serverTimestampFields: ["createdAt"],
      data: {
        tenantId: TENANT_ID,
        channel: sendWhatsApp ? "whatsapp" : "sms",
        sendSms,
        sendWhatsApp,
        sendInApp,
        audience,
        category: audience === "parents" ? group : "",
        departmentId: audience === "parents" ? "" : department,
        recipientIds: chosen.map((item) => item.id),
        recipientUserIds: chosen.map((item) => item.userId).filter(Boolean),
        recipientPhones: chosen.map((item) => item.phone),
        recipientCount: chosen.length,
        message: message.trim(),
        status: "queued",
        createdBy: user?.uid || "",
      },
    });
    setFeedback(
      `${chosen.length} recipient${chosen.length === 1 ? "" : "s"} queued. Delivery and in-app notification status will update automatically.`,
    );
    setMessage("");
  };
  const option = (
    label: string,
    checked: boolean,
    setter: (value: boolean) => void,
  ) => (
    <Pressable
      onPress={() => setter(!checked)}
      className="mr-2 mt-2 flex-row items-center rounded-xl bg-slate-100 px-3 py-2"
    >
      <Text className="mr-2 text-lg">{checked ? "☑" : "☐"}</Text>
      <Text className="text-sm">{label}</Text>
    </Pressable>
  );
  return (
    <AdminPageShell
      title="Bulk SMS / WhatsApp"
      subtitle="Choose recipients and select how they should receive this message."
    >
      <ScrollView>
        <View className="mt-5 rounded-3xl border-[3px] border-blue-600 bg-white p-5">
          <Text className="font-bold">Send through</Text>
          <View className="mt-1 flex-row flex-wrap">
            {option("SMS", sendSms, setSendSms)}
            {option("WhatsApp", sendWhatsApp, setSendWhatsApp)}
            {option("ASTEM-SSM in-app notification", sendInApp, setSendInApp)}
          </View>
          <Text className="mt-2 text-xs text-slate-500">
            Select one phone channel. In-app notification can be combined with
            SMS or WhatsApp.
          </Text>
          <Text className="mt-4 font-bold">Audience</Text>
          <View className="mt-2 flex-row flex-wrap">
            {[
              ["parents", "Parents"],
              ["teachingStaff", "Teaching Staff"],
              ["nonTeachingStaff", "Non-teaching Staff"],
              ["allStaff", "All Staff"],
            ].map(([value, label]) => (
              <Pressable
                key={value}
                onPress={() => {
                  setAudience(value as Audience);
                  setSelected([]);
                }}
                className={`mb-2 mr-2 rounded-full px-3 py-2 ${audience === value ? "bg-primary" : "bg-slate-100"}`}
              >
                <Text
                  className={
                    audience === value
                      ? "font-bold text-white"
                      : "text-slate-700"
                  }
                >
                  {label}
                </Text>
              </Pressable>
            ))}
          </View>
          {audience === "parents" ? (
            <>
              <Text className="mt-3 font-bold">Parent category</Text>
              <View className="mt-2 flex-row flex-wrap">
                {[
                  "All parents",
                  "Preschool",
                  "Primary",
                  "JHS",
                  "SHS",
                  "Other",
                ].map((value) => (
                  <Pressable
                    key={value}
                    onPress={() => setGroup(value)}
                    className={`mb-2 mr-2 rounded-full px-3 py-2 ${group === value ? "bg-primary" : "bg-slate-100"}`}
                  >
                    <Text>{value}</Text>
                  </Pressable>
                ))}
              </View>
            </>
          ) : (
            <TextInput
              value={department}
              onChangeText={setDepartment}
              placeholder="Department ID, or __unassigned"
              className="mt-3 rounded-2xl bg-slate-50 px-4 py-3"
            />
          )}
          <Text className="mt-3 text-sm">
            {visible.length} recipients · {selected.length} selected
          </Text>
          {visible.map((item) => (
            <Pressable
              key={item.id}
              onPress={() => toggle(item.id)}
              className="mt-2 rounded-xl border-[3px] border-emerald-600 p-3"
            >
              <Text className="font-bold">
                {selected.includes(item.id) ? "☑ " : "☐ "}
                {item.name}
              </Text>
              <Text className="text-xs text-slate-500">
                {item.phone} · {item.role} · {item.departmentId || "Unassigned"}
              </Text>
            </Pressable>
          ))}
          <TextInput
            multiline
            value={message}
            onChangeText={setMessage}
            placeholder="Write your message..."
            className="mt-4 rounded-2xl bg-slate-50 px-4 py-4"
          />
          <Pressable
            onPress={() => void send()}
            className="mt-4 items-center rounded-2xl bg-primary px-4 py-4"
          >
            <Text className="font-bold text-white">Queue message</Text>
          </Pressable>
          {!!feedback && (
            <Text className="mt-4 rounded-2xl bg-blue-50 p-4 text-sm">
              {feedback}
            </Text>
          )}
        </View>
      </ScrollView>
    </AdminPageShell>
  );
}
