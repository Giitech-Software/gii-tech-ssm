import { useState } from "react";
import { Pressable, Text, View } from "react-native";
import { TeacherPageShell } from "../../src/components/TeacherPageShell";
import {
  generateInstitutionalAiAnalysis,
  type MobileInstitutionalAiAnalysis,
} from "../../src/services/institutionalAiService";

export default function TeacherAiAnalysisPage() {
  const [analysis, setAnalysis] =
    useState<MobileInstitutionalAiAnalysis | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const run = async () => {
    setBusy(true);
    setError("");
    try {
      setAnalysis(await generateInstitutionalAiAnalysis({ scope: "teacher" }));
    } catch (value) {
      setError(
        value instanceof Error
          ? value.message
          : "Unable to generate teaching analysis.",
      );
    } finally {
      setBusy(false);
    }
  };
  const sections: Array<[string, string[] | undefined]> = [
    ["Key findings", analysis?.keyFindings],
    ["Possible causes", analysis?.possibleCauses],
    ["Positive effects", analysis?.positiveEffects],
    ["Negative effects", analysis?.negativeEffects],
    ["Recommended teaching actions", analysis?.recommendations],
  ];
  return (
    <TeacherPageShell
      title="AI class analysis"
      subtitle="Review class and subject patterns with practical teaching suggestions."
    >
      <Pressable
        disabled={busy}
        onPress={() => void run()}
        className="mt-5 rounded-2xl bg-primary px-4 py-4 disabled:opacity-50"
      >
        <Text className="text-center font-bold text-white">
          {busy ? "Analysing..." : "Analyse my classes"}
        </Text>
      </Pressable>
      {!!error && (
        <Text className="mt-4 rounded-xl bg-red-100 p-4 text-red-700">
          {error}
        </Text>
      )}
      {analysis && (
        <>
          <View className="mt-5 rounded-2xl border-[3px] border-blue-600 bg-sky-50 p-5">
            <Text className="text-lg font-black text-slate-900">Summary</Text>
            <Text className="mt-3 text-sm leading-6 text-slate-700">
              {analysis.executiveSummary}
            </Text>
          </View>
          <View className="mt-4 gap-3">
            {sections.map(([title, items]) => (
              <View
                key={title}
                className="rounded-2xl border-[3px] border-violet-600 bg-white p-5"
              >
                <Text className="font-black text-slate-900">{title}</Text>
                {(items || []).map((item, index) => (
                  <Text
                    key={index}
                    className="mt-2 text-sm leading-5 text-slate-600"
                  >
                    • {item}
                  </Text>
                ))}
              </View>
            ))}
          </View>
        </>
      )}
    </TeacherPageShell>
  );
}
