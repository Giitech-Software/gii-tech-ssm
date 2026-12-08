/* Report-control data is hydrated from the remote reporting services on mount. */
/* eslint-disable react-hooks/set-state-in-effect */
import { useCallback, useEffect, useState } from "react";
import { Pressable, Text, TextInput, View } from "react-native";
import { AdminPageShell } from "../../src/components/AdminPageShell";
import { StudentDataState } from "../../src/components/StudentDataState";
import { useAuth } from "../../src/contexts/AuthContext";
import { fetchAdminDirectory } from "../../src/services/adminService";
import {
  buildPublishedReport,
  currentAcademicYear,
  fetchAdminFamilyReports,
  reportDocumentId,
} from "../../src/services/adminFamilyReportService";
import {
  mobileApprovalId,
  fetchMobileApprovals,
  setMobileApproval,
} from "../../src/services/mobileReportApprovalService";
import { useSync } from "../../src/contexts/SyncContext";

export default function MobileReportControlPage() {
  const { user } = useAuth();
  const { queueWrite } = useSync();
  const [directory, setDirectory] = useState<any>(null);
  const [reports, setReports] = useState<any>(null);
  const [approvals, setApprovals] = useState<Map<string, string>>(new Map());
  const [year, setYear] = useState(currentAcademicYear());
  const [term, setTerm] = useState("Term 1");
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [offline, setOffline] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const load = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    setError("");
    try {
      const [directoryResult, reportResult, approvalResult] = await Promise.all(
        [
          fetchAdminDirectory(user.uid),
          fetchAdminFamilyReports(user.uid),
          fetchMobileApprovals(year.trim(), term),
        ],
      );
      setDirectory(directoryResult.data);
      setReports(reportResult);
      setApprovals(approvalResult);
      setOffline(
        directoryResult.source === "cache" || reportResult.source === "cache",
      );
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "Unable to load report control data.",
      );
    } finally {
      setLoading(false);
    }
  }, [term, user, year]);
  useEffect(() => {
    void load();
  }, [load]);
  const students =
    directory?.students.filter((item: any) => item.status !== "archived") || [];
  const approveAll = async () => {
    if (!user || !students.length) return;
    setSaving(true);
    try {
      for (const student of students)
        await setMobileApproval(
          student.studentId,
          year.trim(),
          term,
          "approved",
          user.uid,
        );
      setNotice(`${students.length} reports approved and locked.`);
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Bulk approval failed.");
    } finally {
      setSaving(false);
    }
  };
  const publishApproved = async () => {
    if (!user || !directory || !reports) return;
    setSaving(true);
    let published = 0;
    let skipped = 0;
    try {
      for (const student of students) {
        if (
          approvals.get(
            mobileApprovalId(student.studentId, year.trim(), term),
          ) !== "approved"
        ) {
          skipped++;
          continue;
        }
        try {
          const report = buildPublishedReport(
            student,
            directory.classes || [],
            reports,
            year.trim(),
            term,
          );
          await queueWrite({
            path: `studentReports/${reportDocumentId(student.studentId, year.trim(), term)}`,
            type: "set",
            merge: true,
            serverTimestampFields: ["publishedAt", "updatedAt"],
            data: {
              ...report,
              publishedBy: user.uid,
              approvalStatus: "approved",
            },
          });
          published++;
        } catch {
          skipped++;
        }
      }
      setNotice(
        `${published} approved reports queued for publication; ${skipped} skipped.`,
      );
    } finally {
      setSaving(false);
    }
  };
  return (
    <AdminPageShell
      title="Report control"
      subtitle="Approve, lock, and publish completed term reports from mobile."
    >
      <StudentDataState
        error={error}
        loading={loading}
        offline={offline}
        onRefresh={load}
      />
      <View className="mt-5 rounded-3xl border-[3px] border-blue-600 bg-white p-5">
        <Text className="font-extrabold text-slate-900">Reporting period</Text>
        <TextInput
          className="mt-3 rounded-2xl border border-slate-200 px-4 py-3"
          onChangeText={setYear}
          value={year}
          placeholder="Academic year"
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
        <Pressable
          disabled={saving || !students.length}
          onPress={() => void approveAll()}
          className="mt-4 rounded-2xl bg-primary px-4 py-4"
        >
          <Text className="text-center font-bold text-white">
            {saving ? "Processing..." : "Approve and lock all"}
          </Text>
        </Pressable>
        <Pressable
          disabled={saving || !students.length}
          onPress={() => void publishApproved()}
          className="mt-3 rounded-2xl border border-primary px-4 py-4"
        >
          <Text className="text-center font-bold text-white">
            Publish approved reports
          </Text>
        </Pressable>
      </View>
      {notice && (
        <Text className="mt-4 rounded-2xl bg-emerald-50 p-4 text-sm font-semibold text-emerald-700">
          {notice}
        </Text>
      )}
      <Text className="mt-6 text-lg font-extrabold text-slate-900">
        Approval status
      </Text>
      {students.map((student: any) => {
        const status =
          approvals.get(
            mobileApprovalId(student.studentId, year.trim(), term),
          ) || "draft";
        return (
          <View
            className="mt-3 rounded-3xl border-[3px] border-violet-600 bg-white p-5"
            key={student.studentId}
          >
            <View className="flex-row justify-between">
              <View>
                <Text className="font-extrabold text-slate-900">
                  {student.displayName}
                </Text>
                <Text className="mt-1 text-xs text-slate-500">
                  {student.studentId} | {student.classId}
                </Text>
              </View>
              <Text
                className={`font-black ${status === "approved" ? "text-emerald-700" : "text-amber-700"}`}
              >
                {status === "approved" ? "LOCKED" : "DRAFT"}
              </Text>
            </View>
          </View>
        );
      })}
    </AdminPageShell>
  );
}
