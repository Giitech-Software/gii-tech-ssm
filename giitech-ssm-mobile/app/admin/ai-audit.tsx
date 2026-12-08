/* eslint-disable react-hooks/set-state-in-effect */
import { useCallback, useEffect, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { AdminPageShell } from "../../src/components/AdminPageShell";
import {
  fetchAiAudit,
  type MobileAiAudit,
} from "../../src/services/adminAiAuditService";
export default function AdminAiAuditPage() {
  const [items, setItems] = useState<MobileAiAudit[]>([]);
  const [error, setError] = useState("");
  const load = useCallback(async () => {
    try {
      setItems(await fetchAiAudit());
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to load AI audit.");
    }
  }, []);
  useEffect(() => {
    void load();
  }, [load]);
  return (
    <AdminPageShell
      title="AI grading audit"
      subtitle="Review AI suggestions and teacher approval decisions."
    >
      <Pressable
        onPress={() => void load()}
        className="mt-5 self-start rounded-xl bg-primary px-4 py-3"
      >
        <Text className="font-bold text-white">Refresh audit</Text>
      </Pressable>
      {error && (
        <Text className="mt-4 rounded-xl bg-red-100 p-4 text-red-700">
          {error}
        </Text>
      )}
      <View className="mt-5 flex-row flex-wrap gap-2">
        <AuditMetric label="All" value={items.length} color="#2563EB" />
        <AuditMetric
          label="Pending"
          value={
            items.filter(
              (item) => (item.aiSuggestion?.status || "pending") === "pending",
            ).length
          }
          color="#F59E0B"
        />
        <AuditMetric
          label="Approved"
          value={
            items.filter((item) => item.aiSuggestion?.status === "approved")
              .length
          }
          color="#10B981"
        />
        <AuditMetric
          label="Rejected"
          value={
            items.filter((item) => item.aiSuggestion?.status === "rejected")
              .length
          }
          color="#EF4444"
        />
      </View>
      <View className="mt-5 gap-3">
        {items.map((item) => {
          const suggestion = item.aiSuggestion!;
          const status = suggestion.status || "pending";
          return (
            <View key={item.id} className="rounded-2xl border-[3px] border-violet-600 bg-white p-5 shadow-sm">
              <Text className="font-bold text-slate-900">
                {item.assignmentName || "Assessment"}
              </Text>
              <Text className="mt-1 text-xs text-slate-500">
                {item.studentName || item.id}
              </Text>
              <Text className="mt-3 text-lg font-black text-white">
                {suggestion.score}% Â· {status}
              </Text>
              <Text className="mt-2 text-sm leading-5 text-slate-600">
                {suggestion.feedback}
              </Text>
              <Text className="mt-2 text-xs text-slate-500">
                Reviewer:{" "}
                {item.aiApprovedBy ||
                  item.aiRejectedBy ||
                  "Pending teacher decision"}
              </Text>
            </View>
          );
        })}
        {!items.length && !error && (
          <Text className="rounded-2xl border-[3px] border-violet-600 bg-violet-50 p-6 text-center text-violet-800">
            No AI audit records found.
          </Text>
        )}
      </View>
    </AdminPageShell>
  );
}

function AuditMetric({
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
      <Text className="mt-2 text-xl font-black text-slate-900">{value}</Text>
      <Text className="text-[10px] font-bold uppercase text-slate-500">
        {label}
      </Text>
    </View>
  );
}
