/* Assignment data is hydrated from the remote student service on mount. */
/* eslint-disable react-hooks/set-state-in-effect */
import { useCallback, useEffect, useState } from "react";
import { useRouter } from "expo-router";
import { Pressable, Text, View } from "react-native";
import { StudentDataState } from "../../src/components/StudentDataState";
import { StudentPageShell } from "../../src/components/StudentPageShell";
import { useAuth } from "../../src/contexts/AuthContext";
import {
  fetchStudentAssignments,
  type StudentAssignment,
} from "../../src/services/studentDetailService";

function formatDueDate(value: string | null) {
  if (!value) return "No due date";
  return new Date(value).toLocaleDateString();
}

export default function StudentAssignmentsPage() {
  const router = useRouter();
  const { user } = useAuth();
  const [assignments, setAssignments] = useState<StudentAssignment[]>([]);
  const [loading, setLoading] = useState(false);
  const [offline, setOffline] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    setError("");
    try {
      const result = await fetchStudentAssignments(user.uid);
      setAssignments(result.data);
      setOffline(result.source === "cache");
    } catch (loadError) {
      setError(
        loadError instanceof Error
          ? loadError.message
          : "Unable to load assignments.",
      );
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    void load();
  }, [load]);

  const now = Date.now();
  const dueSoon = assignments.filter((assignment) => {
    if (!assignment.dueDate) return false;
    const due = new Date(assignment.dueDate).getTime();
    return due > now && due - now <= 3 * 24 * 60 * 60 * 1000;
  }).length;
  const completed = assignments.filter(
    (assignment) => assignment.status === "submitted",
  ).length;

  return (
    <StudentPageShell
      subtitle="Review coursework deadlines and the assignments you have already submitted."
      title="My assignments"
    >
      <StudentDataState
        error={error}
        loading={loading}
        offline={offline}
        onRefresh={load}
      />
      <View className="mt-5 flex-row gap-2">
        <View className="flex-1 rounded-2xl border-2 border-sky-200 bg-white p-4 shadow-sm">
          <Text className="text-xs font-bold uppercase tracking-wide text-slate-500">
            Total assigned
          </Text>
          <Text className="mt-2 text-2xl font-black text-sky-700">
            {assignments.length}
          </Text>
        </View>
        <View className="flex-1 rounded-2xl border-2 border-amber-200 bg-white p-4 shadow-sm">
          <Text className="text-xs font-bold uppercase tracking-wide text-slate-500">
            Due soon
          </Text>
          <Text className="mt-2 text-2xl font-black text-amber-700">
            {dueSoon}
          </Text>
        </View>
        <View className="flex-1 rounded-2xl border-2 border-emerald-200 bg-white p-4 shadow-sm">
          <Text className="text-xs font-bold uppercase tracking-wide text-slate-500">
            Completed
          </Text>
          <Text className="mt-2 text-2xl font-black text-emerald-700">
            {completed}
          </Text>
        </View>
      </View>
      {!loading && !assignments.length && !error && (
        <Text className="surface-muted mt-8 border-[3px] border-amber-600 bg-amber-50 p-6 text-center text-sm text-slate-700">
          No assignments found yet.
        </Text>
      )}
      <View className="mt-4">
        {assignments.map((assignment) => (
          <View
            className="surface mb-3 border-[3px] border-blue-600 bg-white p-5 shadow-sm"
            key={assignment.id}
          >
            <View className="flex-row items-start justify-between">
              <View className="mr-3 flex-1">
                <Text className="text-lg font-extrabold text-slate-900">
                  {assignment.title}
                </Text>
                <Text className="mt-1 text-sm font-semibold text-sky-700">
                  {assignment.subject}
                </Text>
              </View>
              <Text
                className={`rounded-full px-3 py-2 text-xs font-bold ${
                  assignment.status === "submitted"
                    ? "bg-emerald-100 text-emerald-800"
                    : "bg-amber-100 text-amber-800"
                }`}
              >
                {assignment.status}
              </Text>
            </View>
            {!!assignment.description && (
              <Text className="mt-3 text-sm leading-5 text-slate-600">
                {assignment.description}
              </Text>
            )}
            <Text className="mt-4 text-xs font-bold uppercase tracking-wider text-slate-500">
              Due {formatDueDate(assignment.dueDate)} | {assignment.type}
            </Text>
            <Pressable
              className="btn-primary mt-4 bg-sky-700 active:bg-sky-800"
              onPress={() =>
                router.push(`./submission?assignmentId=${assignment.id}`)
              }
            >
              <Text className="text-sm font-bold text-white">
                {assignment.status === "submitted"
                  ? "Update response"
                  : "Open assignment"}
              </Text>
            </Pressable>
          </View>
        ))}
      </View>
    </StudentPageShell>
  );
}
