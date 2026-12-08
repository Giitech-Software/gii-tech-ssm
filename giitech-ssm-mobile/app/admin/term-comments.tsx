import { useEffect, useState } from "react";
import { Pressable, Text, TextInput, View } from "react-native";
import { AdminPageShell } from "../../src/components/AdminPageShell";
import { useAuth } from "../../src/contexts/AuthContext";
import { fetchAdminDirectory } from "../../src/services/adminService";
import {
  getMobileTermComments,
  saveMobileTermComments,
} from "../../src/services/mobileTermCommentsService";

const panels = {
  weaknesses: [
    "Needs support with reading and comprehension",
    "Needs support with written expression",
    "Needs support with numeracy and problem solving",
    "Needs improved concentration and task completion",
    "Needs greater confidence participating in class",
  ],
  interventions: [
    "Small-group instruction",
    "One-to-one teacher support",
    "Additional practice activities",
    "Peer support and guided revision",
    "Parent-supported learning plan",
  ],
  nextSteps: [
    "Continue targeted practice next term",
    "Review progress with the parent or guardian",
    "Provide an individual learning goal",
    "Provide additional one-to-one support",
    "Refer for further academic support",
  ],
  conduct: [
    "Respectful and cooperative",
    "Participates positively in class",
    "Needs reminders to follow routines",
    "Needs support with focus and behaviour",
    "Shows improvement in conduct",
  ],
  attendance: [
    "Excellent attendance and punctuality",
    "Good attendance with occasional lateness",
    "Attendance needs closer monitoring",
    "Frequent absences are affecting progress",
    "Punctuality needs improvement",
  ],
};

export default function MobileTermCommentsPage() {
  const { user } = useAuth();
  const [students, setStudents] = useState<any[]>([]);
  const [studentId, setStudentId] = useState("");
  const [year, setYear] = useState(
    `${new Date().getFullYear()}/${new Date().getFullYear() + 1}`,
  );
  const [term, setTerm] = useState("Term 1");
  const [strengths, setStrengths] = useState("");
  const [weaknesses, setWeaknesses] = useState("");
  const [interventions, setInterventions] = useState("");
  const [nextSteps, setNextSteps] = useState("");
  const [conductRemark, setConductRemark] = useState("");
  const [attendanceRemark, setAttendanceRemark] = useState("");
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  useEffect(() => {
    if (user)
      void fetchAdminDirectory(user.uid)
        .then((result) => setStudents(result.data.students))
        .catch(() => setError("Unable to load students."));
  }, [user]);
  useEffect(() => {
    if (!studentId) return;
    void getMobileTermComments(studentId, year, term)
      .then((data) => {
        setStrengths(String(data.strengths || data.interests || ""));
        setWeaknesses(String(data.weaknesses || ""));
        setInterventions(String(data.interventions || ""));
        setNextSteps(String(data.nextSteps || ""));
        setConductRemark(String(data.conductRemark || ""));
        setAttendanceRemark(String(data.attendanceRemark || ""));
      })
      .catch(() => setError("Unable to load learner comments."));
  }, [studentId, term, year]);
  const save = async () => {
    if (!user || !studentId || !year.trim())
      return setError("Select a student and academic year.");
    setSaving(true);
    setError("");
    try {
      await saveMobileTermComments({
        studentId,
        academicYear: year.trim(),
        term,
        interests: strengths,
        strengths,
        weaknesses,
        interventions,
        attendanceRemark,
        conductRemark,
        nextSteps,
        updatedBy: user.uid,
      });
      setNotice("Learner development comments saved.");
    } catch {
      setError("Unable to save learner comments.");
    } finally {
      setSaving(false);
    }
  };
  return (
    <AdminPageShell
      title="Learner development"
      subtitle="Record progress, support needs, interventions, conduct, and attendance context for the next teacher."
    >
      <View className="mt-5 gap-4">
        {error && (
          <Text className="rounded-2xl bg-red-50 p-4 text-red-700">
            {error}
          </Text>
        )}
        {notice && (
          <Text className="rounded-2xl bg-emerald-50 p-4 text-emerald-700">
            {notice}
          </Text>
        )}
        <View className="rounded-3xl border-[3px] border-cyan-600 bg-white p-5">
          <Text className="font-bold text-slate-700">Student</Text>
          <View className="mt-3 flex-row flex-wrap">
            {students.map((student) => (
              <Pressable
                key={student.studentId}
                onPress={() => setStudentId(student.studentId)}
                className={`mb-2 mr-2 rounded-full px-3 py-3 ${studentId === student.studentId ? "bg-primary" : "bg-slate-100"}`}
              >
                <Text
                  className={`text-xs font-bold ${studentId === student.studentId ? "text-white" : "text-slate-700"}`}
                >
                  {student.displayName}
                </Text>
              </Pressable>
            ))}
          </View>
          <TextInput
            className="mt-3 rounded-2xl bg-slate-50 px-4 py-3"
            value={year}
            onChangeText={setYear}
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
                  className={
                    term === item ? "font-bold text-white" : "text-slate-700"
                  }
                >
                  {item}
                </Text>
              </Pressable>
            ))}
          </View>
        </View>
        <Field
          label="Strengths"
          value={strengths}
          onChangeText={setStrengths}
          placeholder="What the learner does well"
        />
        <Field
          label="Weaknesses / learning needs"
          value={weaknesses}
          onChangeText={setWeaknesses}
          placeholder="What needs focused support"
          options={panels.weaknesses}
        />
        <Field
          label="Intervention approach"
          value={interventions}
          onChangeText={setInterventions}
          placeholder="What support was tried and what worked"
          options={panels.interventions}
        />
        <Field
          label="Next steps / recommendation"
          value={nextSteps}
          onChangeText={setNextSteps}
          placeholder="Recommended next action"
          options={panels.nextSteps}
        />
        <Field
          label="Conduct remark"
          value={conductRemark}
          onChangeText={setConductRemark}
          placeholder="Conduct observation"
          options={panels.conduct}
        />
        <Field
          label="Attendance remark"
          value={attendanceRemark}
          onChangeText={setAttendanceRemark}
          placeholder="Attendance and punctuality summary"
          options={panels.attendance}
        />
        <Pressable
          disabled={saving || !studentId}
          onPress={() => void save()}
          className={`rounded-2xl px-4 py-4 ${saving || !studentId ? "bg-slate-300" : "bg-primary"}`}
        >
          <Text className="text-center font-bold text-white">
            {saving ? "Saving..." : "Save learner development"}
          </Text>
        </Pressable>
      </View>
    </AdminPageShell>
  );
}
function Field({
  label,
  value,
  onChangeText,
  placeholder,
  options,
}: {
  label: string;
  value: string;
  onChangeText: (value: string) => void;
  placeholder: string;
  options?: string[];
}) {
  return (
    <View className="rounded-3xl border-[3px] border-violet-600 bg-white p-5">
      <Text className="font-bold text-slate-700">{label}</Text>
      {options && (
        <View className="mt-3 flex-row flex-wrap">
          {options.map((option) => (
            <Pressable
              key={option}
              onPress={() => onChangeText(option)}
              className={`mb-2 mr-2 rounded-full px-3 py-2 ${value === option ? "bg-primary" : "bg-slate-100"}`}
            >
              <Text
                className={`text-xs ${value === option ? "font-bold text-white" : "text-slate-700"}`}
              >
                {option}
              </Text>
            </Pressable>
          ))}
        </View>
      )}
      <TextInput
        className="mt-3 min-h-20 rounded-2xl bg-slate-50 px-4 py-3 text-slate-900"
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor="#94a3b8"
        multiline
        textAlignVertical="top"
      />
    </View>
  );
}
