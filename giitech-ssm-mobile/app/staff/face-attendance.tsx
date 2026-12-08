import { useEffect, useRef, useState } from "react";
import { Pressable, Text, View } from "react-native";
import {
  CameraView,
  useCameraPermissions,
  type CameraView as CameraViewType,
} from "expo-camera";
import { useRouter } from "expo-router";
import { useAuth } from "../../src/contexts/AuthContext";
import { db } from "../../src/firebaseConfig";
import { collection, getDocs, query, where } from "firebase/firestore";
import { TENANT_ID } from "../../src/config/tenant";
import { verifyAttendanceFace } from "../../src/services/attendanceFaceService";
import { saveCheckIn } from "../../src/services/staffAttendanceService";
import { SharedPageShell } from "../../src/components/SharedPageShell";

export default function StaffFaceAttendancePage() {
  const { user } = useAuth();
  const router = useRouter();
  const camera = useRef<CameraViewType>(null);
  const [permission, requestPermission] = useCameraPermissions();
  const [staffId, setStaffId] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  useEffect(() => {
    if (!user) return;
    void getDocs(
      query(
        collection(db, "teachers"),
        where("tenantId", "==", TENANT_ID),
        where("userId", "==", user.uid),
      ),
    ).then((snapshot) =>
      setStaffId(
        String(
          snapshot.docs[0]?.data()?.teacherId ||
            snapshot.docs[0]?.id ||
            user.uid,
        ),
      ),
    );
  }, [user]);
  const capture = async () => {
    if (!camera.current || !staffId || !user) return;
    setBusy(true);
    setMessage("");
    try {
      const photo = await camera.current.takePictureAsync({
        quality: 0.8,
        base64: true,
      });
      if (!photo?.base64) throw new Error("Unable to capture a face photo.");
      const result = await verifyAttendanceFace(staffId, photo.base64);
      if (!result.passed) throw new Error("Face could not be verified.");
      await saveCheckIn(
        staffId,
        new Date().toISOString().slice(0, 10),
        "",
        user.uid,
        "rekognition-face-match",
      );
      setMessage("Face verified and check-in recorded.");
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "Face verification failed.",
      );
    } finally {
      setBusy(false);
    }
  };
  return (
    <SharedPageShell
      title="Facial check-in"
      subtitle="Verify your identity with the front camera before recording attendance."
    >
      <View className="surface mt-5 border-[3px] border-blue-600 bg-blue-50 p-5">
        <Text className="text-sm leading-5 text-slate-600">
          Camera access is required. No image upload is used.
        </Text>
        {!permission?.granted ? (
          <Pressable
            className="btn-primary mt-4"
            onPress={() => void requestPermission()}
          >
            <Text className="font-black text-white">Allow camera</Text>
          </Pressable>
        ) : (
          <>
            <CameraView
              ref={camera}
              className="mt-4 h-96 overflow-hidden rounded-2xl"
              facing="front"
            />
            <Pressable
              disabled={busy || !staffId}
              onPress={() => void capture()}
              className={`btn-primary mt-4 ${busy ? "bg-slate-400" : ""}`}
            >
              <Text className="text-center font-black text-white">
                {busy ? "Verifying..." : "Capture and verify"}
              </Text>
            </Pressable>
          </>
        )}
        {!!message && (
          <Text className="status-success mt-4 text-sm font-semibold">
            {message}
          </Text>
        )}
        <Pressable onPress={() => router.back()} className="mt-4">
          <Text className="text-center font-bold text-primary">
            Back to attendance
          </Text>
        </Pressable>
      </View>
    </SharedPageShell>
  );
}
