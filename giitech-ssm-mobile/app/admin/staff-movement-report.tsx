import { useEffect, useState } from "react";
import { Text, View } from "react-native";
import { AdminPageShell } from "../../src/components/AdminPageShell";
import { collection, getDocs, query, orderBy } from "firebase/firestore";
import { db } from "../../src/firebaseConfig";
type RecordItem = {
  id: string;
  staffId?: string;
  date?: string;
  status?: string;
  movementEvents?: {
    type: string;
    time?: string;
    reason?: string;
    earlyDeparture?: boolean;
  }[];
};
export default function StaffMovementReportPage() {
  const [records, setRecords] = useState<RecordItem[]>([]);
  const [error, setError] = useState("");
  useEffect(() => {
    void getDocs(
      query(collection(db, "staffAttendance"), orderBy("date", "desc")),
    )
      .then((snapshot) =>
        setRecords(
          snapshot.docs.map((item) => ({
            id: item.id,
            ...item.data(),
          })) as RecordItem[],
        ),
      )
      .catch((e) =>
        setError(
          e instanceof Error ? e.message : "Unable to load movement records.",
        ),
      );
  }, []);
  return (
    <AdminPageShell
      title="Staff movement report"
      subtitle="Review staff attendance, movement-out events, and early departures."
    >
      {error && (
        <Text className="mt-5 rounded-2xl bg-red-50 p-4 text-red-700">
          {error}
        </Text>
      )}
      <View className="mt-5">
        {records.map((record) => (
          <View
            key={record.id}
            className="mb-3 rounded-3xl border-[3px] border-violet-600 bg-white p-5"
          >
            <View className="flex-row justify-between">
              <Text className="font-extrabold text-slate-900">
                {record.staffId || "Staff member"}
              </Text>
              <Text className="font-bold text-primary">
                {record.date || "Undated"}
              </Text>
            </View>
            <Text className="mt-2 text-sm text-slate-600">
              Attendance: {record.status || "Not recorded"}
            </Text>
            {(record.movementEvents || []).map((event, index) => (
              <View
                key={`${record.id}-${index}`}
                className="mt-3 rounded-2xl bg-slate-50 p-3"
              >
                <Text className="font-bold capitalize text-slate-800">
                  {event.type} ·{" "}
                  {event.time
                    ? new Date(event.time).toLocaleTimeString()
                    : "No time"}
                </Text>
                {event.reason && (
                  <Text className="mt-1 text-xs text-slate-500">
                    {event.reason}
                  </Text>
                )}
                {event.earlyDeparture && (
                  <Text className="mt-1 text-xs font-bold text-amber-700">
                    Early departure
                  </Text>
                )}
              </View>
            ))}
            {!record.movementEvents?.length && (
              <Text className="mt-2 text-xs text-slate-500">
                No movement events.
              </Text>
            )}
          </View>
        ))}
        {!records.length && !error && (
          <Text className="rounded-2xl border-[3px] border-violet-600 bg-white p-6 text-center text-slate-500">
            No staff attendance records found.
          </Text>
        )}
      </View>
    </AdminPageShell>
  );
}
