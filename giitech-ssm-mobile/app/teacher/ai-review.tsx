/* AI review items are hydrated from the remote assessment service on mount. */
/* eslint-disable react-hooks/set-state-in-effect */
import { useCallback, useEffect, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { TeacherPageShell } from "../../src/components/TeacherPageShell";
import { useAuth } from "../../src/contexts/AuthContext";
import {
  decideTeacherAiSuggestion,
  fetchTeacherAiItems,
  generateTeacherAiSuggestion,
  type AiReviewItem,
} from "../../src/services/teacherAiAssessmentService";
export default function TeacherAiReviewPage() {
  const { user } = useAuth();
  const [items, setItems] = useState<AiReviewItem[]>([]);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const load = useCallback(async () => {
    if (!user) return;
    try {
      setItems(await fetchTeacherAiItems(user.uid));
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "Unable to load AI review items.",
      );
    }
  }, [user]);
  useEffect(() => {
    void load();
  }, [load]);
  const generate = async (item: AiReviewItem) => {
    setBusy(item.id);
    try {
      await generateTeacherAiSuggestion(item.id);
      await load();
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "Unable to generate suggestion.",
      );
    } finally {
      setBusy("");
    }
  };
  const decide = async (item: AiReviewItem, approved: boolean) => {
    if (!user || !item.aiSuggestion) return;
    setBusy(item.id);
    try {
      await decideTeacherAiSuggestion(
        item.id,
        item.aiSuggestion,
        user.uid,
        approved,
      );
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to update suggestion.");
    } finally {
      setBusy("");
    }
  };
  return (
    <TeacherPageShell
      title="AI mark review"
      subtitle="Review provider suggestions and approve marks before they are published."
    >
      {error && (
        <Text className="mt-5 rounded-xl bg-red-100 p-4 text-red-700">
          {error}
        </Text>
      )}
      <View className="mt-5 gap-3">
        {items.map((item) => (
          <View
            key={item.id}
            className="rounded-2xl border-[3px] border-blue-600 bg-white p-5 shadow-sm"
          >
            <Text className="text-lg font-bold text-slate-900">
              {item.assignmentName || "Assessment"}
            </Text>
            <Text className="mt-1 text-xs font-semibold uppercase tracking-wide text-slate-500">
              Student: {item.studentName || "Unknown"}
            </Text>
            {item.aiSuggestion?.status === "pending" ? (
              <>
                <View className="mt-4 rounded-xl border-[3px] border-amber-600 bg-amber-50 p-4">
                  <Text className="text-sm leading-5 text-slate-700">
                    {item.aiSuggestion.feedback}
                  </Text>
                  <Text className="mt-2 font-bold text-amber-700">
                    Suggested: {item.aiSuggestion.score}%
                  </Text>
                </View>
                <View className="mt-4 flex-row gap-2">
                  <Pressable
                    onPress={() => void decide(item, true)}
                    className="rounded-xl bg-emerald-600 px-4 py-3"
                  >
                    <Text className="font-bold text-white">Approve</Text>
                  </Pressable>
                  <Pressable
                    onPress={() => void decide(item, false)}
                    className="rounded-xl bg-red-50 px-4 py-3"
                  >
                    <Text className="font-bold text-red-700">Reject</Text>
                  </Pressable>
                </View>
              </>
            ) : (
              <Pressable
                disabled={!!busy}
                onPress={() => void generate(item)}
                className="mt-4 rounded-xl bg-primary px-4 py-3"
              >
                <Text className="text-center font-bold text-white">
                  {busy === item.id ? "Generating..." : "Generate suggestion"}
                </Text>
              </Pressable>
            )}
          </View>
        ))}
        {!items.length && (
          <Text className="rounded-2xl border-[3px] border-violet-600 bg-white p-6 text-center text-slate-500">
            No eligible written submissions found.
          </Text>
        )}
      </View>
    </TeacherPageShell>
  );
}
