/* Library-loan data is hydrated from the remote student service on mount. */
/* eslint-disable react-hooks/set-state-in-effect */
import { useCallback, useEffect, useMemo, useState } from "react";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { Text, View } from "react-native";
import { StudentDataState } from "../../src/components/StudentDataState";
import { StudentPageShell } from "../../src/components/StudentPageShell";
import { useAuth } from "../../src/contexts/AuthContext";
import {
  fetchMyLibraryLoans,
  type LibraryLoan,
} from "../../src/services/libraryService";

export default function StudentLibraryPage() {
  const { user } = useAuth();
  const [loans, setLoans] = useState<LibraryLoan[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const load = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    setError("");
    try {
      setLoans(await fetchMyLibraryLoans(user.uid));
    } catch (loadError) {
      setError(
        loadError instanceof Error
          ? loadError.message
          : "Unable to load library records.",
      );
    } finally {
      setLoading(false);
    }
  }, [user]);
  useEffect(() => {
    void load();
  }, [load]);
  const active = useMemo(
    () => loans.filter((loan) => loan.status !== "returned"),
    [loans],
  );
  const overdue = loans.filter((loan) => loan.status === "overdue").length;
  const returned = loans.filter((loan) => loan.status === "returned").length;
  return (
    <StudentPageShell
      title="My library"
      subtitle="Track borrowed books, due dates, returns, and overdue records."
    >
      <StudentDataState
        error={error}
        loading={loading}
        offline={false}
        onRefresh={load}
      />
      <View className="mt-5 flex-row gap-3">
        <View className="flex-1 rounded-xl border-2 border-slate-200 border-l-4 border-l-blue-600 bg-white p-4 shadow-sm">
          <MaterialCommunityIcons
            color="#2563eb"
            name="book-open-page-variant-outline"
            size={24}
          />
          <Text className="mt-3 text-2xl font-black text-slate-900">
            {active.length}
          </Text>
          <Text className="mt-1 text-xs font-semibold text-slate-500">
            Active loans
          </Text>
        </View>
        <View className="flex-1 rounded-xl border-2 border-slate-200 border-l-4 border-l-amber-600 bg-white p-4 shadow-sm">
          <MaterialCommunityIcons
            color="#d97706"
            name="calendar-alert"
            size={24}
          />
          <Text className="mt-3 text-2xl font-black text-slate-900">
            {overdue}
          </Text>
          <Text className="mt-1 text-xs font-semibold text-slate-500">
            Overdue
          </Text>
        </View>
        <View className="flex-1 rounded-xl border-2 border-slate-200 border-l-4 border-l-emerald-600 bg-white p-4 shadow-sm">
          <MaterialCommunityIcons
            color="#059669"
            name="check-circle-outline"
            size={24}
          />
          <Text className="mt-3 text-2xl font-black text-slate-900">
            {returned}
          </Text>
          <Text className="mt-1 text-xs font-semibold text-slate-500">
            Returned
          </Text>
        </View>
      </View>
      <View className="mt-5">
        {loans.map((loan) => (
          <View
            key={loan.id}
            className="mb-3 flex-row items-center justify-between rounded-2xl border-[3px] border-blue-600 bg-white p-5 shadow-sm"
          >
            <View className="flex-1">
              <Text className="text-base font-extrabold text-slate-900">
                {loan.bookTitle}
              </Text>
              <Text className="mt-1 text-sm text-slate-500">
                Due {loan.dueDate}
              </Text>
            </View>
            <Text
              className={`rounded-full px-3 py-2 text-xs font-bold ${loan.status === "overdue" ? "bg-red-100 text-red-700" : loan.status === "returned" ? "bg-slate-100 text-slate-600" : "bg-amber-100 text-amber-800"}`}
            >
              {loan.status}
            </Text>
          </View>
        ))}
        {!loading && !loans.length && !error && (
          <Text className="surface-muted mt-8 border-[3px] border-blue-600 bg-sky-50 p-6 text-center text-sm text-slate-700">
            No library records found yet.
          </Text>
        )}
      </View>
    </StudentPageShell>
  );
}
