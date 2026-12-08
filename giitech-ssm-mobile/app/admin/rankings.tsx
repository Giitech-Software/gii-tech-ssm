/* Ranking data is hydrated from the remote analytics service on mount. */
/* eslint-disable react-hooks/set-state-in-effect */
import { useCallback, useEffect, useState } from "react";
import { Text, View } from "react-native";
import { AdminPageShell } from "../../src/components/AdminPageShell";
import { StudentDataState } from "../../src/components/StudentDataState";
import {
  fetchAdminRankings,
  type MobileRanking,
} from "../../src/services/adminRankingService";
export default function AdminRankingsPage() {
  const [rows, setRows] = useState<MobileRanking[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      setRows(await fetchAdminRankings());
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to load rankings.");
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => {
    void load();
  }, [load]);
  return (
    <AdminPageShell
      title="Student rankings"
      subtitle="Compare each learner within their stream and across the full class."
    >
      <StudentDataState
        error={error}
        loading={loading}
        offline={false}
        onRefresh={load}
      />
      <View className="mt-5 gap-3">
        {rows.map((row) => (
          <View
            key={row.studentId}
            className="rounded-2xl border-[3px] border-amber-600 bg-white p-5 shadow-sm"
          >
            <View className="flex-row items-center">
              <Text className="w-12 text-2xl font-black text-slate-900">
                {row.position}
              </Text>
              <View className="flex-1">
                <Text className="font-bold text-slate-900">
                  {row.studentName}
                </Text>
                <Text className="mt-1 text-xs text-slate-500">
                  {row.classId || "Class not assigned"}
                  {row.streamId ? ` · ${row.streamId}` : ""}
                </Text>
              </View>
              <Text className="text-xl font-black text-slate-900">
                {row.average}%
              </Text>
            </View>
            <View className="mt-3 flex-row gap-2">
              <Text className="rounded-full bg-blue-50 px-3 py-2 text-xs font-bold text-blue-800">
                Stream rank: {row.streamPosition || "—"}
              </Text>
              <Text className="rounded-full bg-emerald-50 px-3 py-2 text-xs font-bold text-emerald-800">
                Class rank: {row.classPosition || "—"}
              </Text>
            </View>
          </View>
        ))}
        {!rows.length && !loading && !error && (
          <Text className="rounded-2xl border-[3px] border-amber-600 bg-white p-6 text-center text-slate-500">
            No ranked grade records found.
          </Text>
        )}
      </View>
    </AdminPageShell>
  );
}
