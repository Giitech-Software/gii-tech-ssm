import { useCallback, useEffect, useState } from "react";
import { useRouter } from "expo-router";
import { Image, Pressable, Text, View } from "react-native";
import * as Print from "expo-print";
import * as Sharing from "expo-sharing";
import { AdminPageShell } from "../../src/components/AdminPageShell";
import { StudentDataState } from "../../src/components/StudentDataState";
import { useAuth } from "../../src/contexts/AuthContext";
import {
  fetchAdminFamilyReports,
  type AdminFamilyReportData,
} from "../../src/services/adminFamilyReportService";

export default function AdminReportCardPage() {
  const router = useRouter();
  const { user } = useAuth();
  const [data, setData] = useState<AdminFamilyReportData | null>(null);
  const [loading, setLoading] = useState(false);
  const [offline, setOffline] = useState(false);
  const [error, setError] = useState("");
  const [scope, setScope] = useState<"all" | "class" | "department">("all");
  const [scopeValue, setScopeValue] = useState("");

  const load = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    setError("");
    try {
      const result = await fetchAdminFamilyReports(user.uid);
      setData(result);
      setOffline(result.source === "cache");
    } catch (loadError) {
      setError(
        loadError instanceof Error
          ? loadError.message
          : "Unable to load report cards.",
      );
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    // Initial report retrieval synchronizes the screen with remote school data.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load]);

  const reports = (
    data?.reports.filter((report) => report.published) || []
  ).filter(
    (report) =>
      scope === "all" ||
      (scope === "class"
        ? report.className === scopeValue
        : report.departmentName === scopeValue),
  );
  const scopeOptions = [
    ...new Set(
      (data?.reports || [])
        .map((report) =>
          String(
            scope === "class" ? report.className : report.departmentName || "",
          ),
        )
        .filter(Boolean),
    ),
  ];
  const totalMarks = (report: (typeof reports)[number]) =>
    `${report.subjects.reduce((sum, subject) => sum + Number(subject.finalScore ?? subject.mark ?? 0), 0).toFixed(2)} / ${(report.subjects.length * 100).toFixed(2)}`;
  const exportReports = async () => {
    if (!reports.length) return;
    const html = `<html><head><style>@page{size:A4;margin:12mm}body{font-family:Arial;color:#334155}section{page-break-after:always}table{width:100%;border-collapse:collapse}th,td{border:1px solid #cbd5e1;padding:6px;text-align:left}th{background:#eef2ff}</style></head><body>${reports.map((report) => `<section><h1>${report.schoolName || "School"}</h1><h2>Student Report Card</h2><p>${report.studentName} · ${report.studentId} · ${report.className} · ${report.term} · ${report.academicYear}</p><table><tr><th>Subject</th><th>Final</th><th>Grade</th><th>Remark</th></tr>${report.subjects.map((subject) => `<tr><td>${subject.name}</td><td>${subject.finalScore ?? subject.mark}</td><td>${subject.grade}</td><td>${subject.remark}</td></tr>`).join("")}</table><p><strong>Average:</strong> ${report.averageGrade.toFixed(2)}% &nbsp; <strong>Total marks:</strong> ${totalMarks(report)}</p><div style="margin-top:45px;display:flex;justify-content:space-between"><div style="width:42%;border-top:1px solid #64748b;text-align:center;padding-top:6px">${report.classTeacherName || "Not assigned"}<br/>Class teacher</div><div style="width:42%;text-align:center">${report.schoolSignatureUrl ? `<img src="${report.schoolSignatureUrl}" style="max-height:45px;max-width:150px"/>` : ""}<div style="border-top:1px solid #64748b;padding-top:6px">${report.schoolHeadName || "Authorized school official"}<br/>${report.schoolHeadTitle || "Head of School"}</div></div></div></section>`).join("")}</body></html>`;
    const result = await Print.printToFileAsync({ html });
    if (await Sharing.isAvailableAsync())
      await Sharing.shareAsync(result.uri, {
        mimeType: "application/pdf",
        dialogTitle: "Share report cards PDF",
      });
  };

  return (
    <AdminPageShell
      subtitle="Generate and review released student report cards by term."
      title="Student report cards"
    >
      <StudentDataState
        error={error}
        loading={loading}
        offline={offline}
        onRefresh={load}
      />
      <Pressable
        className="btn-primary mt-5 active:bg-primary"
        onPress={() => router.push("./report-publishing")}
      >
        <Text className="text-sm font-bold text-white">
          Publish a report card
        </Text>
      </Pressable>
      <View className="mt-5 rounded-3xl border-[3px] border-emerald-600 bg-white p-4">
        <Text className="text-sm font-bold text-slate-700">
          Batch report output
        </Text>
        <View className="mt-3 flex-row">
          <Pressable
            className={`mr-2 rounded-full px-4 py-3 ${scope === "all" ? "bg-primary" : "bg-slate-100"}`}
            onPress={() => {
              setScope("all");
              setScopeValue("");
            }}
          >
            <Text
              className={
                scope === "all"
                  ? "font-bold text-white"
                  : "font-bold text-slate-700"
              }
            >
              All
            </Text>
          </Pressable>
          <Pressable
            className={`mr-2 rounded-full px-4 py-3 ${scope === "class" ? "bg-primary" : "bg-slate-100"}`}
            onPress={() => {
              setScope("class");
              setScopeValue("");
            }}
          >
            <Text
              className={
                scope === "class"
                  ? "font-bold text-white"
                  : "font-bold text-slate-700"
              }
            >
              Class
            </Text>
          </Pressable>
          <Pressable
            className={`rounded-full px-4 py-3 ${scope === "department" ? "bg-primary" : "bg-slate-100"}`}
            onPress={() => {
              setScope("department");
              setScopeValue("");
            }}
          >
            <Text
              className={
                scope === "department"
                  ? "font-bold text-white"
                  : "font-bold text-slate-700"
              }
            >
              Department
            </Text>
          </Pressable>
        </View>
        {scope !== "all" && (
          <View className="mt-3 flex-row flex-wrap">
            {scopeOptions.map((option) => (
              <Pressable
                key={option}
                className={`mb-2 mr-2 rounded-full px-3 py-2 ${scopeValue === option ? "bg-slate-800" : "bg-slate-100"}`}
                onPress={() => setScopeValue(option)}
              >
                <Text className="text-xs font-bold text-slate-700">
                  {option}
                </Text>
              </Pressable>
            ))}
          </View>
        )}
        <Pressable
          disabled={!reports.length || (scope !== "all" && !scopeValue)}
          onPress={() => void exportReports()}
          className="mt-3 rounded-2xl bg-emerald-600 px-4 py-3 disabled:opacity-40"
        >
          <Text className="text-center font-bold text-white">
            Export selected reports as PDF
          </Text>
        </Pressable>
      </View>
      <Text className="mt-6 text-lg font-extrabold text-slate-900">
        Released report cards
      </Text>
      {reports.map((report) => (
        <View
          className="mt-3 rounded-3xl border-[3px] border-blue-600 bg-white p-5"
          key={report.id}
        >
          <View className="flex-row justify-between">
            <View className="mr-3 flex-1">
              <Text className="text-base font-extrabold text-slate-900">
                {report.studentName}
              </Text>
              <Text className="mt-1 text-xs text-slate-500">
                {report.studentId} | {report.className}
              </Text>
            </View>
            <Text className="font-black text-primary">
              {report.averageGrade.toFixed(1)}%
            </Text>
          </View>
          <Text className="mt-3 text-sm text-slate-600">
            {report.term} | {report.academicYear} | {report.subjects.length}{" "}
            subjects
          </Text>
          <Text className="mt-1 text-sm text-slate-600">
            Attendance {report.attendance.present}/{report.attendance.total}
          </Text>
          <Text className="mt-1 text-sm font-semibold text-slate-700">
            Total marks: {totalMarks(report)}
          </Text>
          <Text className="mt-1 text-sm text-slate-600">
            Class position:{" "}
            {report.positions?.class
              ? `${report.positions.class.position} of ${report.positions.class.total}`
              : "-"}{" "}
            · Stream:{" "}
            {report.positions?.stream
              ? `${report.positions.stream.position} of ${report.positions.stream.total}`
              : "-"}
          </Text>
          {report.educationLevel === "shs" && (
            <Text className="mt-1 text-sm text-slate-600">
              Department:{" "}
              {report.positions?.department
                ? `${report.positions.department.position} of ${report.positions.department.total}`
                : "-"}
            </Text>
          )}
          <Text className="mt-1 text-sm text-slate-600">
            Overall position:{" "}
            {report.positions?.overall
              ? `${report.positions.overall.position} of ${report.positions.overall.total}`
              : "-"}
          </Text>
          <View className="mt-5 flex-row gap-4 border-t border-slate-100 pt-4">
            <View className="flex-1 items-center pt-8">
              <View className="w-full border-t border-slate-500 pt-2">
                <Text className="text-center text-xs font-bold text-slate-700">
                  {report.classTeacherName || "Not assigned"}
                </Text>
                <Text className="text-center text-xs text-slate-500">
                  Class teacher
                </Text>
              </View>
            </View>
            <View className="flex-1 items-center">
              <View className="h-8 justify-end">
                {!!report.schoolSignatureUrl && (
                  <Image
                    source={{ uri: report.schoolSignatureUrl }}
                    className="h-8 w-32"
                    resizeMode="contain"
                  />
                )}
              </View>
              <View className="w-full border-t border-slate-500 pt-2">
                <Text className="text-center text-xs font-bold text-slate-700">
                  {report.schoolHeadName || "Authorized school official"}
                </Text>
                <Text className="text-center text-xs text-slate-500">
                  {report.schoolHeadTitle || "Head of School"}
                </Text>
              </View>
            </View>
          </View>
          <View className="mt-4 border-t border-slate-100 pt-3">
            <Text className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Subject results
            </Text>
            {report.subjects.map((subject) => (
              <View
                className="mt-2 flex-row justify-between"
                key={subject.name}
              >
                <Text className="flex-1 text-sm text-slate-700">
                  {subject.name}
                </Text>
                <Text className="text-xs text-slate-500">
                  Class {subject.classScore ?? "-"} · Exam{" "}
                  {subject.examScore ?? "-"} · Final{" "}
                  {subject.finalScore ?? subject.mark}
                </Text>
              </View>
            ))}
          </View>
          {!!report.interests && (
            <Text className="mt-3 text-sm text-slate-600">
              Interests: {report.interests}
            </Text>
          )}
          {!!report.conductRemark && (
            <Text className="mt-1 text-sm text-slate-600">
              Conduct: {report.conductRemark}
            </Text>
          )}
          {!!report.attendanceRemark && (
            <Text className="mt-1 text-sm text-slate-600">
              Attendance remark: {report.attendanceRemark}
            </Text>
          )}
          {!!report.nextSteps && (
            <Text className="mt-1 text-sm text-slate-600">
              Next steps: {report.nextSteps}
            </Text>
          )}
          {report.pending && (
            <Text className="mt-2 text-xs font-bold uppercase text-amber-700">
              Queued
            </Text>
          )}
        </View>
      ))}
      {!loading && !reports.length && (
        <Text className="mt-5 rounded-2xl border-[3px] border-violet-600 bg-white p-6 text-center text-sm text-slate-500">
          No released report cards found.
        </Text>
      )}
    </AdminPageShell>
  );
}
