import { useState } from "react";
import { Pressable, Text, TextInput, View } from "react-native";
import { CameraView, useCameraPermissions } from "expo-camera";
import { SharedPageShell } from "../../src/components/SharedPageShell";
import { findMobileStudent, parseStudentQr, saveMobileQrAttendance, type MobileStudent } from "../../src/services/mobileQrAttendanceService";

type AttendanceStatus = "Present" | "Absent";

export default function MobileQrAttendancePage() {
  const [permission, requestPermission] = useCameraPermissions();
  const [student, setStudent] = useState<MobileStudent | null>(null);
  const [manual, setManual] = useState("");
  const [status, setStatus] = useState<AttendanceStatus>("Present");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  const lookup = async (value: string) => {
    if (!value.trim()) return;
    setBusy(true);
    setMessage("");
    try { setStudent(await findMobileStudent(parseStudentQr(value))); }
    catch (error) { setMessage(error instanceof Error ? error.message : "Unable to find student."); }
    finally { setBusy(false); }
  };

  const save = async () => {
    if (!student) return;
    setBusy(true);
    setMessage("");
    try { await saveMobileQrAttendance(student, status); setMessage(`${student.displayName || student.studentId} marked ${status.toLowerCase()}.`); }
    catch (error) { setMessage(error instanceof Error ? error.message : "Unable to save attendance."); }
    finally { setBusy(false); }
  };

  return <SharedPageShell title="Student QR attendance" subtitle="Scan a student identity code or enter the student ID to record attendance.">
    <ScannerCard permissionGranted={Boolean(permission?.granted)} requestPermission={requestPermission} onScan={(value) => { if (!busy && !student) void lookup(value); }} />
    <ManualLookup value={manual} onChange={setManual} busy={busy} onLookup={() => void lookup(manual)} />
    {student && <StudentConfirmation student={student} status={status} setStatus={setStatus} busy={busy} onSave={() => void save()} />}
    {!!message && <Text className="status-success mt-4 text-sm font-semibold">{message}</Text>}
  </SharedPageShell>;
}

function ScannerCard({ permissionGranted, requestPermission, onScan }: { permissionGranted: boolean; requestPermission: () => Promise<unknown>; onScan: (value: string) => void }) {
  if (!permissionGranted) return <View className="surface mt-5 border-primary p-5"><Text className="text-sm leading-5 text-slate-600">Camera access is required for QR scanning.</Text><Pressable className="btn-primary mt-4" onPress={() => void requestPermission()}><Text className="font-bold text-white">Allow camera</Text></Pressable></View>;
  return <View className="surface mt-5 h-64 overflow-hidden p-1"><CameraView className="flex-1 overflow-hidden rounded-xl" barcodeScannerSettings={{ barcodeTypes: ["qr"] }} onBarcodeScanned={({ data }) => onScan(data)} /></View>;
}

function ManualLookup({ value, onChange, busy, onLookup }: { value: string; onChange: (value: string) => void; busy: boolean; onLookup: () => void }) {
  return <View className="surface mt-5 p-5"><Text className="eyebrow">Student ID</Text><TextInput value={value} onChangeText={onChange} placeholder="Enter student ID" placeholderTextColor="#94a3b8" className="input mt-3" /><Pressable disabled={busy || !value.trim()} onPress={onLookup} className="btn-primary mt-3"><Text className="font-bold text-white">Find student</Text></Pressable></View>;
}

function StudentConfirmation({ student, status, setStatus, busy, onSave }: { student: MobileStudent; status: AttendanceStatus; setStatus: (value: AttendanceStatus) => void; busy: boolean; onSave: () => void }) {
  return <View className="surface mt-5 border-emerald-200 p-5"><Text className="eyebrow text-emerald-700">Student found</Text><Text className="mt-2 text-lg font-bold text-slate-900">{student.displayName || student.studentId}</Text><Text className="mt-1 text-sm text-slate-500">Class: {student.classId || "—"}</Text><View className="mt-4 flex-row gap-2"><StatusButton label="Present" selected={status === "Present"} onPress={() => setStatus("Present")} /><StatusButton label="Absent" selected={status === "Absent"} onPress={() => setStatus("Absent")} /></View><Pressable disabled={busy} onPress={onSave} className="btn-primary mt-4 bg-slate-950"><Text className="text-center font-bold text-white">{busy ? "Saving..." : "Save attendance"}</Text></Pressable></View>;
}

function StatusButton({ label, selected, onPress }: { label: AttendanceStatus; selected: boolean; onPress: () => void }) {
  return <Pressable onPress={onPress} className={`rounded-xl px-4 py-3 ${selected ? label === "Present" ? "bg-emerald-600" : "bg-red-600" : "bg-slate-100"}`}><Text className={selected ? "font-bold text-white" : "font-bold text-slate-700"}>{label}</Text></Pressable>;
}
