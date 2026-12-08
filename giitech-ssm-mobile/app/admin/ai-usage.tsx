/* eslint-disable react-hooks/set-state-in-effect */
import { useCallback, useEffect, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { AdminPageShell } from "../../src/components/AdminPageShell";
import {
  fetchMonthlyAiUsage,
  type MobileAiUsage,
} from "../../src/services/adminAiUsageService";
export default function AdminAiUsagePage() {
  const [rows, setRows] = useState<MobileAiUsage[]>([]);
  const [error, setError] = useState("");
  const load = useCallback(async () => {
    try {
      setRows(await fetchMonthlyAiUsage());
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to load AI usage.");
    }
  }, []);
  useEffect(() => {
    void load();
  }, [load]);
  return (
    <AdminPageShell
      title="AI usage report"
      subtitle="Review monthly generations, token usage, and estimated provider cost."
    >
      <Pressable
        onPress={() => void load()}
        className="mt-5 self-start rounded-xl bg-primary px-4 py-3"
      >
        <Text className="font-bold text-white">Refresh usage</Text>
      </Pressable>
      {error && (
        <Text className="mt-4 rounded-xl bg-red-100 p-4 text-red-700">
          {error}
        </Text>
      )}
      <View className="mt-5 flex-row flex-wrap gap-2">
        <UsageMetric
          label="Generations"
          value={rows.reduce(
            (sum, row) => sum + Number(row.generationCount || 0),
            0,
          )}
          color="#2563EB"
        />
        <UsageMetric
          label="Input tokens"
          value={rows.reduce(
            (sum, row) => sum + Number(row.inputTokens || 0),
            0,
          )}
          color="#8B5CF6"
        />
        <UsageMetric
          label="Output tokens"
          value={rows.reduce(
            (sum, row) => sum + Number(row.outputTokens || 0),
            0,
          )}
          color="#10B981"
        />
      </View>
      <View className="mt-5 gap-3">
        {rows.map((row) => (
          <View
            key={row.id}
            className="rounded-2xl border-[3px] border-violet-600 bg-white p-5 shadow-sm"
          >
            <Text className="text-lg font-bold text-slate-900">{row.id}</Text>
            <Text className="mt-2 text-sm text-slate-600">
              Generations: {Number(row.generationCount || 0).toLocaleString()}
            </Text>
            <Text className="mt-1 text-sm text-slate-600">
              Estimated cost: {Number(row.estimatedCost || 0).toFixed(2)}
            </Text>
            <Text className="mt-1 text-xs text-slate-500">
              Input: {Number(row.inputTokens || 0).toLocaleString()} Â· Output:{" "}
              {Number(row.outputTokens || 0).toLocaleString()}
            </Text>
          </View>
        ))}
        {!rows.length && !error && (
          <Text className="rounded-2xl border-[3px] border-violet-600 bg-violet-50 p-6 text-center text-violet-800">
            No AI usage recorded yet.
          </Text>
        )}
      </View>
    </AdminPageShell>
  );
}
function UsageMetric({
  label,
  value,
  color,
}: {
  label: string;
  value: number;
  color: string;
}) {
  return (
    <View
      className="flex-1 rounded-l-xl border border-l-4 border-slate-200 bg-white p-3"
      style={{ borderLeftColor: color }}
    >
      <View
        className="h-2 w-8 rounded-full"
        style={{ backgroundColor: color }}
      />
      <Text className="mt-2 text-xl font-black text-slate-900">
        {value.toLocaleString()}
      </Text>
      <Text className="text-[10px] font-bold uppercase text-slate-500">
        {label}
      </Text>
    </View>
  );
}
