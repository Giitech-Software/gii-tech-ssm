/* eslint-disable react-hooks/set-state-in-effect */
import { useCallback, useEffect, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { AdminPageShell } from "../../src/components/AdminPageShell";
import {
  fetchAiBudgetAlerts,
  type MobileAiAlert,
} from "../../src/services/adminAiAlertService";
export default function AdminAiAlertsPage() {
  const [items, setItems] = useState<MobileAiAlert[]>([]);
  const [error, setError] = useState("");
  const load = useCallback(async () => {
    try {
      setItems(await fetchAiBudgetAlerts());
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "Unable to load budget alerts.",
      );
    }
  }, []);
  useEffect(() => {
    void load();
  }, [load]);
  return (
    <AdminPageShell
      title="AI budget alerts"
      subtitle="Review monthly warnings raised by the AI budget guard."
    >
      <Pressable
        onPress={() => void load()}
        className="mt-5 self-start rounded-xl bg-amber-100 px-4 py-3"
      >
        <Text className="font-bold text-amber-800">Refresh alerts</Text>
      </Pressable>
      {error && (
        <Text className="mt-4 rounded-xl bg-red-100 p-4 text-red-700">
          {error}
        </Text>
      )}
      <View className="mt-5 gap-3">
        {items.map((item) => (
          <View
            key={item.id}
            className="rounded-2xl border-[3px] border-amber-600 bg-amber-50 p-5 shadow-sm"
          >
            <Text className="font-bold text-amber-900">
              {item.month || item.id} budget warning
            </Text>
            <Text className="mt-2 text-sm text-amber-800">
              Estimated cost: {Number(item.estimatedCost || 0).toFixed(2)} of{" "}
              {Number(item.budget || 0).toFixed(2)}
            </Text>
            <Text className="mt-1 text-xs text-amber-700">
              Threshold: {Math.round(Number(item.threshold || 0.8) * 100)}%
            </Text>
          </View>
        ))}
        {!items.length && !error && (
          <Text className="rounded-2xl border-[3px] border-amber-600 bg-amber-50 p-6 text-center text-amber-800">
            No budget alerts recorded.
          </Text>
        )}
      </View>
    </AdminPageShell>
  );
}
