import { useEffect, useMemo, useRef, useState } from "react";
import { Image, Pressable, Text, TextInput, View } from "react-native";
import { CameraView, useCameraPermissions } from "expo-camera";
import { collection, getDocs } from "firebase/firestore";
import { AdminPageShell } from "../../src/components/AdminPageShell";
import { useAuth } from "../../src/contexts/AuthContext";
import {
  fetchAdminDirectory,
  type AdminDirectoryData,
} from "../../src/services/adminService";
import { enrollAttendanceFace } from "../../src/services/attendanceFaceService";
import { db } from "../../src/firebaseConfig";

export default function FaceEnrollmentPage() {
  const { user } = useAuth();
  const cameraRef = useRef<CameraView>(null);
  const [permission, requestPermission] = useCameraPermissions();
  const [directory, setDirectory] = useState<AdminDirectoryData | null>(null);
  const [enrolled, setEnrolled] = useState<Record<string, boolean>>({});
  const [selected, setSelected] = useState("");
  const [search, setSearch] = useState("");
  const [camera, setCamera] = useState(false);
  const [photo, setPhoto] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  useEffect(() => {
    if (user) {
      void fetchAdminDirectory(user.uid)
        .then((result) => setDirectory(result.data))
        .catch((value) =>
          setError(
            value instanceof Error
              ? value.message
              : "Unable to load directory.",
          ),
        );
    }
    void getDocs(collection(db, "attendanceFaceEnrollments"))
      .then((snapshot) => {
        const statuses = Object.fromEntries(
          snapshot.docs.map((item) => [
            String(item.data().schoolId || item.id).replace(
              "astem-ssm-001_",
              "",
            ),
            true,
          ]),
        );
        setEnrolled(statuses);
      })
      .catch(() =>
        setMessage(
          "Enrollment statuses are protected; you can still enroll a selected person.",
        ),
      );
  }, [user]);
  const people = useMemo(
    () =>
      [
        ...(directory?.students || []).map((item) => ({
          schoolId: item.studentId,
          name: item.displayName,
          kind: "Student",
        })),
        ...(directory?.staff || []).map((item) => ({
          schoolId: item.teacherId,
          name: item.displayName,
          kind: "Staff",
        })),
      ].filter((item) =>
        `${item.name} ${item.schoolId}`
          .toLowerCase()
          .includes(search.toLowerCase()),
      ),
    [directory, search],
  );
  const choose = (schoolId: string) => {
    setSelected(schoolId);
    setPhoto("");
    setCamera(false);
    setMessage("");
    setError("");
  };
  const openCamera = async () => {
    if (!permission?.granted) {
      const result = await requestPermission();
      if (!result.granted) return setError("Camera permission is required.");
    }
    setPhoto("");
    setCamera(true);
  };
  const capture = async () => {
    if (!cameraRef.current) return;
    setBusy(true);
    setError("");
    try {
      const result = await cameraRef.current.takePictureAsync({
        base64: true,
        quality: 0.8,
      });
      if (!result?.base64)
        throw new Error("The camera did not return an image.");
      setPhoto(result.base64);
      setCamera(false);
      setMessage("Photo captured. Review it, then tap Enroll face.");
    } catch (value) {
      setError(
        value instanceof Error ? value.message : "Unable to capture the photo.",
      );
    } finally {
      setBusy(false);
    }
  };
  const enroll = async () => {
    if (!selected || !photo)
      return setError("Capture a face photo before enrolling.");
    setBusy(true);
    setError("");
    try {
      await enrollAttendanceFace(selected, photo);
      setEnrolled((current) => ({ ...current, [selected]: true }));
      setMessage(`${selected} enrolled successfully.`);
    } catch (value) {
      setError(value instanceof Error ? value.message : "Enrollment failed.");
    } finally {
      setBusy(false);
    }
  };
  return (
    <AdminPageShell
      title="Face enrollment"
      subtitle="Enroll or replace a face linked to a student or staff school ID."
    >
      {message && (
        <Text className="mt-5 rounded-2xl bg-emerald-50 p-4 font-semibold text-emerald-700">
          {message}
        </Text>
      )}
      {error && (
        <Text className="mt-5 rounded-2xl bg-red-50 p-4 font-semibold text-red-700">
          {error}
        </Text>
      )}
      <TextInput
        className="mt-5 rounded-2xl border-[3px] border-blue-600 bg-white px-4 py-3"
        placeholder="Search name or school ID"
        value={search}
        onChangeText={setSearch}
      />
      {people.map((item) => (
        <Pressable
          key={`${item.kind}-${item.schoolId}`}
          onPress={() => choose(item.schoolId)}
          className={`mt-2 rounded-2xl border-[3px] p-4 ${selected === item.schoolId ? "border-blue-600 bg-blue-50" : "border-slate-200 bg-white"}`}
        >
          <View className="flex-row justify-between">
            <Text className="font-bold text-slate-900">{item.name}</Text>
            <Text
              className={`text-xs font-bold ${enrolled[item.schoolId] ? "text-emerald-700" : "text-amber-700"}`}
            >
              {enrolled[item.schoolId] ? "Enrolled" : "Not enrolled"}
            </Text>
          </View>
          <Text className="mt-1 text-xs text-slate-500">
            {item.kind} Â· {item.schoolId}
          </Text>
        </Pressable>
      ))}
      {selected && !camera && (
        <>
          <Pressable
            disabled={busy}
            onPress={() => void openCamera()}
            className="mt-5 rounded-2xl bg-primary p-4"
          >
            <Text className="text-center font-bold text-white">
              {photo ? "Retake photo" : "Take face photo"}
            </Text>
          </Pressable>
          {photo && (
            <>
              <Image
                source={{ uri: `data:image/jpeg;base64,${photo}` }}
                className="mt-4 h-64 w-full rounded-2xl"
                resizeMode="cover"
              />
              <Pressable
                disabled={busy}
                onPress={() => void enroll()}
                className="mt-3 rounded-2xl bg-accent2 p-4"
              >
                <Text className="text-center font-bold text-white">
                  {busy
                    ? "Enrolling..."
                    : enrolled[selected]
                      ? "Replace enrollment"
                      : "Enroll face"}
                </Text>
              </Pressable>
            </>
          )}
        </>
      )}
      {camera && (
        <View className="mt-5 overflow-hidden rounded-3xl border-[3px] border-emerald-600 bg-white p-2">
          <CameraView ref={cameraRef} facing="front" className="h-96" />
          <Pressable
            disabled={busy}
            onPress={() => void capture()}
            className="mt-3 rounded-2xl bg-accent2 p-4"
          >
            <Text className="text-center font-bold text-white">
              {busy ? "Capturing..." : "Capture photo"}
            </Text>
          </Pressable>
        </View>
      )}
      <Text className="mt-5 text-xs leading-5 text-slate-500">
        Use one well-lit, front-facing person. Capture first, then enroll or
        replace the existing face.
      </Text>
    </AdminPageShell>
  );
}
