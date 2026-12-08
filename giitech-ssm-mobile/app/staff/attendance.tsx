import { useEffect, useRef, useState } from "react";
import { Ionicons } from "@expo/vector-icons";
import { Pressable, Text, TextInput, View } from "react-native";
import {
  CameraView,
  useCameraPermissions,
  type CameraView as CameraViewType,
} from "expo-camera";
import * as LocalAuthentication from "expo-local-authentication";
import { collection, getDocs, query, where } from "firebase/firestore";
import { useRouter } from "expo-router";
import { SharedPageShell as StaffPageShell } from "../../src/components/SharedPageShell";
import { useAuth } from "../../src/contexts/AuthContext";
import { db } from "../../src/firebaseConfig";
import { verifyAttendanceFace } from "../../src/services/attendanceFaceService";
import {
  getRecords,
  getSettings,
  saveCheckIn,
  saveMovement,
  type StaffAttendanceSettings,
} from "../../src/services/staffAttendanceService";

const today = () => new Date().toISOString().slice(0, 10);
const formatTime = (value?: string) =>
  value
    ? new Date(value).toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
      })
    : "â€”";
type AttendanceRecord = {
  id: string;
  date?: string;
  status?: string;
  checkInAt?: string;
};

export default function StaffAttendancePage() {
  const { user } = useAuth();
  const router = useRouter();
  const camera = useRef<CameraViewType>(null);
  const [permission, requestPermission] = useCameraPermissions();
  const [policy, setPolicy] = useState<StaffAttendanceSettings | null>(null);
  const [staffId, setStaffId] = useState("");
  const [records, setRecords] = useState<AttendanceRecord[]>([]);
  const [verified, setVerified] = useState(false);
  const [deviceVerified, setDeviceVerified] = useState(false);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  const [showCamera, setShowCamera] = useState(false);
  const date = today();
  const requiresFace =
    policy?.verificationMode === "biometric" ||
    policy?.verificationMode === "both";
  const record = records.find((item) => item.date === date);
  const checkedIn = Boolean(record?.checkInAt);

  useEffect(() => {
    void getSettings().then(setPolicy);
    if (user)
      void getDocs(
        query(collection(db, "teachers"), where("userId", "==", user.uid)),
      ).then((snapshot) => {
        const profile = snapshot.docs[0]?.data();
        setStaffId(
          String(profile?.teacherId || snapshot.docs[0]?.id || "staff-member"),
        );
      });
  }, [user]);
  useEffect(() => {
    if (staffId) void getRecords(staffId).then(setRecords);
  }, [staffId]);

  const verifyDevice = async () => {
    setBusy(true);
    setMessage("");
    try {
      if (
        !(await LocalAuthentication.hasHardwareAsync()) ||
        !(await LocalAuthentication.isEnrolledAsync())
      )
        throw new Error("Set up Face ID or fingerprint on this device first.");
      const result = await LocalAuthentication.authenticateAsync({
        promptMessage: "Verify your identity to continue",
      });
      if (!result.success)
        throw new Error("Biometric verification was not completed.");
      setDeviceVerified(true);
      setMessage("Device identity verified. You can now check in.");
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "Biometric verification failed.",
      );
    } finally {
      setBusy(false);
    }
  };
  const verifyFace = async () => {
    if (!camera.current || !staffId) return;
    setBusy(true);
    setMessage("");
    try {
      const photo = await camera.current.takePictureAsync({
        quality: 0.8,
        base64: true,
      });
      if (!photo?.base64) throw new Error("Unable to capture a face photo.");
      const result = await verifyAttendanceFace(staffId, photo.base64);
      setVerified(result.passed);
      setShowCamera(false);
      setMessage(
        result.passed
          ? `Face verified at ${result.matchConfidence.toFixed(1)}% confidence.`
          : "Face could not be verified. Try again in good lighting.",
      );
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "Face verification failed.",
      );
    } finally {
      setBusy(false);
    }
  };
  const checkIn = async () => {
    if (!user || !policy || !staffId) return;
    if (requiresFace && !verified && !deviceVerified)
      return setMessage("Complete identity verification first.");
    setBusy(true);
    try {
      const status = await saveCheckIn(
        staffId,
        date,
        note,
        user.uid,
        verified ? "rekognition-face-match" : "device-biometric",
      );
      setMessage(`Check-in recorded as ${status}.`);
      setRecords(await getRecords(staffId));
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "Unable to record attendance.",
      );
    } finally {
      setBusy(false);
    }
  };
  const movement = async (type: "out" | "in") => {
    if (!staffId) return;
    setBusy(true);
    try {
      await saveMovement(staffId, date, type, note);
      setMessage(
        type === "out" ? "Movement out recorded." : "Return recorded.",
      );
      setRecords(await getRecords(staffId));
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "Unable to record movement.",
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <StaffPageShell
      title="Attendance"
      subtitle="Securely record your workday presence and movement from one place."
    >
      <AttendanceSummary date={date} checkedIn={checkedIn} record={record} />
      {!checkedIn && (
        <VerificationCard
          busy={busy}
          verified={verified}
          deviceVerified={deviceVerified}
          showCamera={false}
          permissionGranted={Boolean(permission?.granted)}
          camera={camera}
          onDeviceVerify={verifyDevice}
          onFaceRequest={() => router.push("./face-attendance")}
          onCapture={verifyFace}
        />
      )}
      <AttendanceActions
        note={note}
        setNote={setNote}
        checkedIn={checkedIn}
        busy={busy}
        canCheckIn={!requiresFace || verified || deviceVerified}
        onCheckIn={checkIn}
        onMovement={movement}
      />
      {!!message && (
        <Text className="status-success mt-4 text-sm font-semibold">
          {message}
        </Text>
      )}
      <RecentActivity
        records={records}
        onQr={() => router.push("/staff/qr-attendance")}
      />
    </StaffPageShell>
  );
}

function AttendanceSummary({
  date,
  checkedIn,
  record,
}: {
  date: string;
  checkedIn: boolean;
  record?: AttendanceRecord;
}) {
  return (
    <View className="surface mt-5 border-[3px] border-blue-600 p-5">
      <View className="flex-row items-center justify-between">
        <View>
          <Text className="eyebrow">Today Â· {date}</Text>
          <Text className="mt-2 text-2xl font-black text-slate-950">
            {checkedIn ? "Youâ€™re checked in" : "Ready to check in?"}
          </Text>
        </View>
        <View
          className={`h-12 w-12 items-center justify-center rounded-2xl ${checkedIn ? "bg-emerald-100" : "bg-blue-50"}`}
        >
          <Ionicons
            name={checkedIn ? "checkmark-circle" : "time-outline"}
            size={28}
            color={checkedIn ? "#059669" : "#1E3A8A"}
          />
        </View>
      </View>
      <View className="mt-5 flex-row gap-3">
        <View className="surface-muted flex-1 p-4">
          <Text className="text-xs font-semibold text-slate-500">Check-in</Text>
          <Text className="mt-1 text-lg font-black text-slate-900">
            {formatTime(record?.checkInAt)}
          </Text>
        </View>
        <View className="surface-muted flex-1 p-4">
          <Text className="text-xs font-semibold text-slate-500">Status</Text>
          <Text className="mt-1 text-lg font-black capitalize text-emerald-600">
            {record?.status || "Pending"}
          </Text>
        </View>
      </View>
    </View>
  );
}

function VerificationCard({
  busy,
  verified,
  deviceVerified,
  showCamera,
  permissionGranted,
  camera,
  onDeviceVerify,
  onFaceRequest,
  onCapture,
}: {
  busy: boolean;
  verified: boolean;
  deviceVerified: boolean;
  showCamera: boolean;
  permissionGranted: boolean;
  camera: React.RefObject<CameraViewType | null>;
  onDeviceVerify: () => void;
  onFaceRequest: () => void;
  onCapture: () => void;
}) {
  return (
    <View className="surface mt-4 border-[3px] border-violet-600 p-5">
      <View className="flex-row items-center justify-between">
        <View>
          <Text className="text-lg font-black text-slate-950">
            Identity verification
          </Text>
          <Text className="mt-1 text-sm text-slate-500">
            Required before you check in
          </Text>
        </View>
        <Text
          className={`rounded-full px-3 py-1 text-xs font-bold ${verified || deviceVerified ? "bg-emerald-100 text-emerald-700" : "bg-amber-100 text-amber-700"}`}
        >
          {verified || deviceVerified ? "Verified" : "Required"}
        </Text>
      </View>
      <View className="mt-4 flex-row gap-3">
        <Pressable
          onPress={onDeviceVerify}
          disabled={busy}
          className={`flex-1 rounded-2xl border-[3px] border-violet-600 bg-violet-50 p-4 ${deviceVerified ? "border-emerald-600 bg-emerald-50" : ""}`}
        >
          <Ionicons name="finger-print-outline" size={24} color="#7C3AED" />
          <Text className="mt-3 font-bold text-slate-900">
            Device biometric
          </Text>
          <Text className="mt-1 text-xs text-slate-500">
            Face ID or fingerprint
          </Text>
        </Pressable>
        <Pressable
          onPress={onFaceRequest}
          disabled={busy}
          className={`flex-1 rounded-2xl border-[3px] border-blue-600 bg-blue-50 p-4 ${verified ? "border-emerald-600 bg-emerald-50" : ""}`}
        >
          <Ionicons name="scan-outline" size={24} color="#2563EB" />
          <Text className="mt-3 font-bold text-slate-900">Face match</Text>
          <Text className="mt-1 text-xs text-slate-500">
            Camera verification
          </Text>
        </Pressable>
      </View>
      {showCamera && permissionGranted && (
        <View className="mt-4 overflow-hidden rounded-2xl bg-slate-950">
          <CameraView ref={camera} className="h-56" facing="front" />
          <Pressable
            onPress={onCapture}
            className="m-3 rounded-xl bg-secondary p-3"
          >
            <Text className="text-center font-black text-slate-950">
              Capture and verify
            </Text>
          </Pressable>
        </View>
      )}
    </View>
  );
}

function AttendanceActions({
  note,
  setNote,
  checkedIn,
  busy,
  canCheckIn,
  onCheckIn,
  onMovement,
}: {
  note: string;
  setNote: (value: string) => void;
  checkedIn: boolean;
  busy: boolean;
  canCheckIn: boolean;
  onCheckIn: () => void;
  onMovement: (type: "out" | "in") => void;
}) {
  return (
    <View className="surface mt-4 border-[3px] border-emerald-600 p-5">
      <Text className="eyebrow">Attendance action</Text>
      <TextInput
        value={note}
        onChangeText={setNote}
        placeholder="Add a note (optional)"
        placeholderTextColor="#94a3b8"
        className="input mt-3"
      />
      {!checkedIn ? (
        <Pressable
          disabled={busy || !canCheckIn}
          onPress={onCheckIn}
          className={`btn-primary mt-3 ${busy || !canCheckIn ? "bg-slate-300" : ""}`}
        >
          <Text className="font-black text-white">
            {busy ? "Verifying..." : "Check in now"}
          </Text>
        </Pressable>
      ) : (
        <View className="mt-3 flex-row gap-3">
          <Pressable
            disabled={busy}
            onPress={() => onMovement("out")}
            className="btn-primary flex-1 bg-slate-900"
          >
            <Text className="text-center font-black text-white">
              Movement out
            </Text>
          </Pressable>
          <Pressable
            disabled={busy}
            onPress={() => onMovement("in")}
            className="btn-secondary flex-1"
          >
            <Text className="text-center font-black text-primary">Return</Text>
          </Pressable>
        </View>
      )}
    </View>
  );
}

function RecentActivity({
  records,
  onQr,
}: {
  records: AttendanceRecord[];
  onQr: () => void;
}) {
  return (
    <>
      <View className="mt-6 flex-row items-center justify-between">
        <Text className="text-lg font-black text-slate-950">
          Recent activity
        </Text>
        <Pressable onPress={onQr}>
          <Text className="font-bold text-primary">Use QR instead</Text>
        </Pressable>
      </View>
      {records.slice(0, 4).map((item) => (
        <View
          key={item.id}
          className="surface mt-3 flex-row items-center border-[3px] border-blue-600 p-4"
        >
          <View className="h-10 w-10 items-center justify-center rounded-xl bg-emerald-50">
            <Ionicons name="calendar-outline" size={20} color="#059669" />
          </View>
          <View className="ml-3 flex-1">
            <Text className="font-bold text-slate-900">{item.date}</Text>
            <Text className="mt-1 text-xs text-slate-500">
              {item.status || "Attendance record"} Â·{" "}
              {formatTime(item.checkInAt)}
            </Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color="#94a3b8" />
        </View>
      ))}
    </>
  );
}
