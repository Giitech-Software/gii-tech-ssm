import { useRouter } from "expo-router";
import { Pressable, Text, View } from "react-native";
import { AdminPageShell } from "../../src/components/AdminPageShell";

const reports = [
  {
    title: "Student reports",
    detail:
      "Search learners and open full academic, attendance, finance, and release records.",
    route: "./analytics",
  },
  {
    title: "Performance report",
    detail:
      "Compare class averages and students with recorded academic performance.",
    route: "./performance-report",
  },
  {
    title: "Attendance report",
    detail:
      "Review attendance rates by class and identify students with attendance concerns.",
    route: "./attendance-report",
  },
  {
    title: "Student report cards",
    detail: "Review released term snapshots and open the publishing workflow.",
    route: "./report-card",
  },
] as const;

export default function AdminReportsPage() {
  const router = useRouter();

  return (
    <AdminPageShell
      subtitle="Access academic and administrative reports from one mobile dashboard."
      title="Reports"
    >
      <View className="mt-5">
        {reports.map((report, index) => {
          const color = ["#2563EB", "#10B981", "#F59E0B", "#8B5CF6"][index];
          return (
            <Pressable
              className="surface surface-hover mb-3 rounded-l-2xl border-[3px] border-slate-200 bg-white p-5 active:bg-slate-50"
              style={{ borderLeftColor: color }}
              key={report.route}
              onPress={() => router.push(report.route)}
            >
              <View
                className="mb-3 h-2 w-9 rounded-full"
                style={{ backgroundColor: color }}
              />
              <Text className="text-lg font-extrabold text-slate-900">
                {report.title}
              </Text>
              <Text className="mt-2 text-sm leading-5 text-slate-500">
                {report.detail}
              </Text>
              <Text className="mt-3 text-xs font-bold uppercase tracking-widest text-primary">
                Open report
              </Text>
            </Pressable>
          );
        })}
      </View>
    </AdminPageShell>
  );
}
