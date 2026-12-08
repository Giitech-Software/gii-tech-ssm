/* Attendance data is hydrated from the remote student service on mount. */
/* eslint-disable react-hooks/set-state-in-effect */
import { useCallback, useEffect, useMemo, useState } from "react";
import { Text, View } from "react-native";
import { StudentDataState } from "../../src/components/StudentDataState";
import { StudentPageShell } from "../../src/components/StudentPageShell";
import { useAuth } from "../../src/contexts/AuthContext";
import {
  fetchStudentAttendance,
  type StudentAttendance,
} from "../../src/services/studentDetailService";

export default function StudentAttendancePage() {
  const { user } = useAuth();
  const [attendance, setAttendance] = useState<StudentAttendance[]>([]);
  const [loading, setLoading] = useState(false);
  const [offline, setOffline] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    setError("");
    try {
      const result = await fetchStudentAttendance(user.uid);
      setAttendance(result.data);
      setOffline(result.source === "cache");
    } catch (loadError) {
      setError(
        loadError instanceof Error
          ? loadError.message
          : "Unable to load attendance.",
      );
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    void load();
  }, [load]);

  const presentDays = useMemo(
    () => attendance.filter((record) => record.status === "Present").length,
    [attendance],
  );
  const attendanceRate = attendance.length
    ? Math.round((presentDays / attendance.length) * 100)
    : 0;

  return (
    <StudentPageShell
      subtitle="Review your daily attendance history and overall rate."
      title="Attendance"
    >
      <StudentDataState
        error={error}
        loading={loading}
        offline={offline}
        onRefresh={load}
      />
      <View className="surface mt-5 border-[3px] border-emerald-600 bg-emerald-50 p-5">
        <Text className="eyebrow text-emerald-700">Attendance rate</Text>
        <Text className="mt-2 text-4xl font-black text-emerald-800">
          {attendanceRate}%
        </Text>
        <Text className="mt-1 text-sm text-emerald-700">
          Present for {presentDays} of {attendance.length} recorded days
        </Text>
      </View>
      <View className="mt-3 flex-row gap-2">
        <View className="flex-1 rounded-2xl border-2 border-l-4 border-emerald-200 border-l-emerald-600 bg-white p-4 shadow-sm">
          <Text className="text-xs font-bold uppercase tracking-wide text-slate-500">
            Present
          </Text>
          <Text className="mt-2 text-2xl font-black text-emerald-700">
            {presentDays}
          </Text>
        </View>
        <View className="flex-1 rounded-2xl border-2 border-l-4 border-red-200 border-l-red-600 bg-white p-4 shadow-sm">
          <Text className="text-xs font-bold uppercase tracking-wide text-slate-500">
            Absent
          </Text>
          <Text className="mt-2 text-2xl font-black text-red-700">
            {attendance.length - presentDays}
          </Text>
        </View>
      </View>
      {!loading && !attendance.length && !error && (
        <Text className="mt-8 text-center text-sm text-slate-500">
          No attendance records found yet.
        </Text>
      )}
      <View className="mt-4">
        {attendance.map((record) => (
          <View
            className="surface mb-3 flex-row items-center justify-between border-[3px] border-blue-600 p-5"
            key={record.id}
          >
            <View>
              <Text className="text-base font-extrabold text-slate-900">
                {record.date}
              </Text>
              {!!record.className && (
                <Text className="mt-1 text-sm text-slate-500">
                  {record.className}
                </Text>
              )}
            </View>
            <Text
              className={`rounded-full px-3 py-2 text-xs font-bold ${
                record.status === "Present"
                  ? "bg-emerald-100 text-emerald-800"
                  : "bg-red-100 text-red-700"
              }`}
            >
              {record.status}
            </Text>
          </View>
        ))}
      </View>
    </StudentPageShell>
  );
}
