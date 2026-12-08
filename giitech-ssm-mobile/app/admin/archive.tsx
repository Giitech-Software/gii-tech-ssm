/* Archive records are hydrated from Firebase when the workspace mounts. */
/* eslint-disable react-hooks/set-state-in-effect */
import { useEffect, useMemo, useState } from "react";
import { Pressable, Text, TextInput, View } from "react-native";
import {
  collection,
  doc,
  getDocs,
  query,
  serverTimestamp,
  updateDoc,
  where,
} from "firebase/firestore";
import { AdminPageShell } from "../../src/components/AdminPageShell";
import { TENANT_ID } from "../../src/config/tenant";
import { db } from "../../src/firebaseConfig";
type RecordType = "Student" | "Staff";
type ArchivedRecord = {
  id: string;
  name: string;
  schoolId: string;
  type: RecordType;
  collectionName: "students" | "teachers" | "staff";
};
export default function ArchivePage() {
  const [records, setRecords] = useState<ArchivedRecord[]>([]);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<"all" | RecordType>("all");
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const load = async () => {
    setLoading(true);
    setError("");
    try {
      const [students, teachers, staff] = await Promise.all([
        getDocs(
          query(collection(db, "students"), where("tenantId", "==", TENANT_ID)),
        ),
        getDocs(
          query(collection(db, "teachers"), where("tenantId", "==", TENANT_ID)),
        ),
        getDocs(
          query(collection(db, "staff"), where("tenantId", "==", TENANT_ID)),
        ),
      ]);
      const rows = [
        ...students.docs.map((item) => ({
          id: item.id,
          type: "Student" as const,
          collectionName: "students" as const,
          data: item.data(),
        })),
        ...teachers.docs.map((item) => ({
          id: item.id,
          type: "Staff" as const,
          collectionName: "teachers" as const,
          data: item.data(),
        })),
        ...staff.docs.map((item) => ({
          id: item.id,
          type: "Staff" as const,
          collectionName: "staff" as const,
          data: item.data(),
        })),
      ];
      setRecords(
        rows
          .filter((item) => item.data.status === "archived")
          .map((item) => ({
            id: item.id,
            type: item.type,
            collectionName: item.collectionName,
            name: String(item.data.displayName || item.data.name || item.id),
            schoolId: String(
              item.data.studentId ||
                item.data.staffId ||
                item.data.teacherId ||
                item.id,
            ),
          })),
      );
    } catch (value) {
      setError(
        value instanceof Error
          ? value.message
          : "Unable to load archived records.",
      );
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => {
    void load();
  }, []);
  const visible = useMemo(
    () =>
      records.filter(
        (item) =>
          (filter === "all" || item.type === filter) &&
          `${item.name} ${item.schoolId}`
            .toLowerCase()
            .includes(search.toLowerCase()),
      ),
    [records, filter, search],
  );
  const restore = async (item: ArchivedRecord) => {
    try {
      await updateDoc(doc(db, item.collectionName, item.id), {
        status: "active",
        loginDisabled: false,
        restoredAt: serverTimestamp(),
      });
      setRecords((current) =>
        current.filter(
          (row) =>
            !(row.id === item.id && row.collectionName === item.collectionName),
        ),
      );
      setMessage(`${item.name} restored successfully.`);
    } catch (value) {
      setError(
        value instanceof Error
          ? value.message
          : "Unable to restore this record.",
      );
    }
  };
  return (
    <AdminPageShell
      title="Archive"
      subtitle="Search and restore graduated or inactive student and staff records."
    >
      <TextInput
        value={search}
        onChangeText={setSearch}
        placeholder="Search name or school ID"
        placeholderTextColor="#94a3b8"
        className="mt-5 rounded-2xl border-[3px] border-blue-600 bg-white px-4 py-4"
      />
      <View className="mt-3 flex-row gap-2">
        {(["all", "Student", "Staff"] as const).map((value) => (
          <Pressable
            key={value}
            onPress={() => setFilter(value)}
            className={`rounded-full px-4 py-3 ${filter === value ? "bg-primary" : "bg-slate-200"}`}
          >
            <Text
              className={`text-xs font-bold ${filter === value ? "text-white" : "text-slate-700"}`}
            >
              {value === "all" ? "All archived" : `${value} records`}
            </Text>
          </Pressable>
        ))}
      </View>
      {!!message && (
        <Text className="mt-4 rounded-2xl bg-emerald-50 p-4 font-semibold text-emerald-700">
          {message}
        </Text>
      )}
      {!!error && (
        <Text className="mt-4 rounded-2xl bg-red-50 p-4 font-semibold text-red-700">
          {error}
        </Text>
      )}
      {loading ? (
        <Text className="mt-8 text-center text-sm text-slate-500">
          Loading archive...
        </Text>
      ) : (
        <View className="mt-4 gap-3">
          {visible.map((item) => (
            <View
              key={`${item.collectionName}-${item.id}`}
              className="rounded-3xl border-[3px] border-blue-600 bg-white p-5"
            >
              <Text className="text-base font-extrabold text-slate-900">
                {item.name}
              </Text>
              <Text className="mt-1 text-xs text-slate-500">
                {item.type} · {item.schoolId}
              </Text>
              <Pressable
                onPress={() => void restore(item)}
                className="mt-4 rounded-2xl bg-primary p-4"
              >
                <Text className="text-center font-bold text-white">
                  Restore record
                </Text>
              </Pressable>
            </View>
          ))}
        </View>
      )}
      {!loading && !visible.length && (
        <Text className="mt-8 rounded-2xl border-[3px] border-blue-600 p-6 text-center text-sm text-slate-500">
          No archived records match your search.
        </Text>
      )}
    </AdminPageShell>
  );
}
