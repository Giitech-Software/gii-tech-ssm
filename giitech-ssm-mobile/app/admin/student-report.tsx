/* eslint-disable react-hooks/set-state-in-effect */
import { Children, useCallback, useEffect, useState } from "react";
import { useLocalSearchParams } from "expo-router";
import { Text, View } from "react-native";
import { AdminPageShell } from "../../src/components/AdminPageShell";
import { StudentDataState } from "../../src/components/StudentDataState";
import { useAuth } from "../../src/contexts/AuthContext";
import {
  fetchStudentReportDetail,
  type StudentReportDetail,
} from "../../src/services/adminAnalyticsService";
import { currency } from "../../src/services/adminFinanceService";
import {
  fetchLearnerProgress,
  type LearnerProgressRecord,
} from "../../src/services/learnerProgressService";

export default function AdminStudentReportPage() {
  const { studentId = "" } = useLocalSearchParams<{ studentId?: string }>();
  const { user } = useAuth();
  const [data, setData] = useState<StudentReportDetail | null>(null);
  const [progress, setProgress] = useState<LearnerProgressRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [offline, setOffline] = useState(false);
  const [error, setError] = useState("");
  const load = useCallback(async () => {
    if (!user || !studentId) return;
    setLoading(true);
    setError("");
    try {
      const [result, history] = await Promise.all([
        fetchStudentReportDetail(user.uid, studentId),
        fetchLearnerProgress(studentId),
      ]);
      setData(result);
      setProgress(history);
      setOffline(result.source === "cache");
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "Unable to load this student report.",
      );
    } finally {
      setLoading(false);
    }
  }, [studentId, user]);
  useEffect(() => {
    void load();
  }, [load]);
  return (
    <AdminPageShell
      title="Student report"
      subtitle="Review academic results, attendance, and the learner context carried forward between classes."
    >
      <StudentDataState
        error={error}
        loading={loading}
        offline={offline}
        onRefresh={load}
      />
      {!!data && (
        <>
          <View className="mt-5 rounded-3xl border-[3px] border-blue-600 bg-primary p-5">
            <Text className="text-xl font-extrabold text-white">
              {data.student.displayName}
            </Text>
            <Text className="mt-1 text-xs text-blue-100">
              {data.student.studentId} | {data.summary.className}
            </Text>
            <Text className="mt-4 text-sm font-bold text-white">
              Academic average: {data.summary.averageGrade.toFixed(1)}%
            </Text>
            <Text className="mt-1 text-sm text-blue-100">
              Attendance: {data.summary.attendancePresent}/
              {data.summary.attendanceTotal} ({data.summary.attendanceRate}%)
            </Text>
            <Text className="mt-1 text-sm text-blue-100">
              Outstanding balance: {currency(data.summary.balance)}
            </Text>
          </View>
          <Section title="Learner progress history">
            {progress.map((item) => (
              <View
                key={item.id}
                className="mt-3 border-t border-slate-100 pt-3"
              >
                <Text className="font-bold text-white">
                  {item.term || "Term"} · {item.academicYear || "Academic year"}
                </Text>
                <ProgressField label="Strengths" value={item.strengths} />
                <ProgressField label="Learning needs" value={item.weaknesses} />
                <ProgressField
                  label="Intervention approach"
                  value={item.interventions}
                />
                <ProgressField label="Next steps" value={item.nextSteps} />
              </View>
            ))}
          </Section>
          <Section title="Recorded grades">
            {data.grades.map((item) => (
              <Row
                key={item.id}
                label={item.subject}
                value={`${item.mark.toFixed(1)}%`}
                meta={`${item.term || "No term"} | ${item.academicYear || "No year"}`}
              />
            ))}
          </Section>
          <Section title="Attendance history">
            {data.attendance.map((item) => (
              <Row
                key={item.id}
                label={item.date || "Undated attendance"}
                value={item.status}
                meta={item.classId}
              />
            ))}
          </Section>
          <Section title="Released reports">
            {data.reports.map((item) => (
              <Row
                key={item.id}
                label={`${item.term} | ${item.academicYear}`}
                value={`${item.averageGrade.toFixed(1)}%`}
                meta={`${item.subjects.length} subjects`}
              />
            ))}
          </Section>
        </>
      )}
    </AdminPageShell>
  );
}
function ProgressField({ label, value }: { label: string; value: string }) {
  return (
    <View className="mt-2">
      <Text className="text-xs font-bold uppercase tracking-wider text-slate-500">
        {label}
      </Text>
      <Text className="mt-1 text-sm leading-5 text-slate-700">
        {value || "Not recorded"}
      </Text>
    </View>
  );
}
function Section({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <View className="mt-4 rounded-3xl border-[3px] border-violet-600 bg-white p-5">
      <Text className="text-lg font-extrabold text-slate-900">{title}</Text>
      {Children.count(children) ? (
        children
      ) : (
        <Text className="mt-3 text-sm text-slate-500">No records found.</Text>
      )}
    </View>
  );
}
function Row({
  label,
  value,
  meta,
}: {
  label: string;
  value: string;
  meta: string;
}) {
  return (
    <View className="mt-3 border-t border-slate-100 pt-3">
      <View className="flex-row justify-between">
        <Text className="mr-3 flex-1 font-bold text-slate-800">{label}</Text>
        <Text className="font-black text-primary">{value}</Text>
      </View>
      <Text className="mt-1 text-xs text-slate-500">{meta}</Text>
    </View>
  );
}
