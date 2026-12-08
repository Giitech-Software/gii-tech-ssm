/* Readiness data is hydrated from the remote reporting service on mount. */
/* eslint-disable react-hooks/set-state-in-effect */
import { useCallback, useEffect, useMemo, useState } from "react";
import { Pressable, Text, TextInput, View } from "react-native";
import { AdminPageShell } from "../../src/components/AdminPageShell";
import { StudentDataState } from "../../src/components/StudentDataState";
import {
  fetchMobileReportReadiness,
  type MobileReadinessRow,
} from "../../src/services/reportReadinessService";

const currentYear = () => {
  const year = new Date().getFullYear();
  return `${year}/${year + 1}`;
};
export default function MobileReportReadinessPage() {
  const [year, setYear] = useState(currentYear());
  const [term, setTerm] = useState("Term 1");
  const [rows, setRows] = useState<MobileReadinessRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [offline, setOffline] = useState(false);
  const [error, setError] = useState("");
  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      setRows(await fetchMobileReportReadiness(year.trim(), term));
      setOffline(false);
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "Unable to load report readiness.",
      );
    } finally {
      setLoading(false);
    }
  }, [term, year]);
  useEffect(() => {
    void load();
  }, [load]);
  const ready = useMemo(() => rows.filter((row) => row.ready).length, [rows]);
  return (
    <AdminPageShell
      title="Report readiness"
      subtitle="Check result completeness and approval before end-of-term publication."
    >
      <StudentDataState
        error={error}
        loading={loading}
        offline={offline}
        onRefresh={load}
      />
      <View className="mt-5 flex-row flex-wrap justify-between">
        <Metric label="Students" value={String(rows.length)} />
        <Metric label="Ready" value={`${ready}/${rows.length}`} />
        <Metric label="Blocked" value={String(rows.length - ready)} />
      </View>
      <View className="mt-5 rounded-3xl border-[3px] border-blue-600 bg-white p-5">
        <Text className="font-extrabold text-slate-900">Reporting period</Text>
        <TextInput
          className="mt-3 rounded-2xl border border-slate-200 px-4 py-3"
          onChangeText={setYear}
          placeholder="Academic year"
          value={year}
        />
        <View className="mt-3 flex-row gap-2">
          {["Term 1", "Term 2", "Term 3"].map((item) => (
            <Pressable
              key={item}
              onPress={() => setTerm(item)}
              className={`rounded-full px-4 py-3 ${term === item ? "bg-primary" : "bg-slate-100"}`}
            >
              <Text
                className={`text-xs font-bold ${term === item ? "text-white" : "text-slate-700"}`}
              >
                {item}
              </Text>
            </Pressable>
          ))}
        </View>
      </View>
      {rows.map((row) => (
        <View
          key={row.studentId}
          className="mt-3 rounded-3xl border-[3px] border-emerald-600 bg-white p-5"
        >
          <View className="flex-row justify-between">
            <View className="flex-1">
              <Text className="font-extrabold text-slate-900">
                {row.studentName}
              </Text>
              <Text className="mt-1 text-xs text-slate-500">
                {row.studentId} | {row.classId}
              </Text>
            </View>
            <Text
              className={`font-black ${row.ready ? "text-emerald-700" : "text-red-700"}`}
            >
              {row.ready ? "READY" : "BLOCKED"}
            </Text>
          </View>
          {row.missingSubjects.length > 0 && (
            <Text className="mt-3 text-sm text-red-700">
              Missing subjects: {row.missingSubjects.join(", ")}
            </Text>
          )}
          {row.missingScores.length > 0 && (
            <Text className="mt-1 text-sm text-red-700">
              Missing scores: {row.missingScores.join(", ")}
            </Text>
          )}
          <Text className="mt-2 text-sm text-slate-600">
            Comments: {row.commentsComplete ? "Complete" : "Missing"} ·
            Approval: {row.approved ? "Approved" : "Draft"}
          </Text>
        </View>
      ))}
    </AdminPageShell>
  );
}
function Metric({ label, value }: { label: string; value: string }) {
  return (
    <View className="mb-3 w-[31%] rounded-3xl bg-white p-4">
      <Text className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
        {label}
      </Text>
      <Text className="mt-2 text-lg font-black text-slate-900">{value}</Text>
    </View>
  );
}
