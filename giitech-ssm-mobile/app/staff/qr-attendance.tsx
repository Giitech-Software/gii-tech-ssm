import { useState } from "react";
import { Pressable, Text, View } from "react-native";
import * as LocalAuthentication from "expo-local-authentication";
import { CameraView, useCameraPermissions } from "expo-camera";
import { SharedPageShell } from "../../src/components/SharedPageShell";
import { useAuth } from "../../src/contexts/AuthContext";
import {
  getSettings,
  saveCombinedCheckIn,
  saveQrCheckIn,
} from "../../src/services/staffAttendanceService";

const today = () => new Date().toISOString().slice(0, 10);

export default function StaffQrAttendancePage() {
  const { user } = useAuth();
  const [permission, requestPermission] = useCameraPermissions();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  const scan = async (value: string) => {
    if (!user || busy) return;
    setBusy(true);
    setMessage("");
    try {
      const payload = JSON.parse(value) as {
        app?: string;
        type?: string;
        userId?: string;
      };
      if (
        payload.app !== "giitech-ssm" ||
        payload.type !== "staff-identity" ||
        payload.userId !== user.uid
      )
        throw new Error(
          "This QR code does not belong to the signed-in staff member.",
        );
      const policy = await getSettings();
      let status: string;
      if (policy.verificationMode === "both") {
        if (
          !(await LocalAuthentication.hasHardwareAsync()) ||
          !(await LocalAuthentication.isEnrolledAsync())
        )
          throw new Error("Set up device biometrics first.");
        const result = await LocalAuthentication.authenticateAsync({
          promptMessage: "Complete biometric verification",
        });
        if (!result.success)
          throw new Error("Biometric verification was not completed.");
        status = await saveCombinedCheckIn(
          user.uid,
          today(),
          "QR and biometric staff verification",
        );
      } else
        status = await saveQrCheckIn(
          user.uid,
          today(),
          "QR staff identity verification",
        );
      setMessage(`Verified check-in recorded as ${status}.`);
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "Unable to verify staff attendance.",
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <SharedPageShell
      title="Staff QR verification"
      subtitle="Scan your ASTEM-SSM staff identity card for attendance verification."
    >
      {!permission?.granted ? (
        <View className="surface mt-5 border-[3px] border-blue-600 p-5">
          <Text className="text-sm leading-5 text-slate-600">
            Camera access is required for staff QR verification.
          </Text>
          <Pressable
            className="btn-primary mt-4"
            onPress={() => void requestPermission()}
          >
            <Text className="font-bold text-white">Allow camera</Text>
          </Pressable>
        </View>
      ) : (
        <View className="surface mt-5 h-80 overflow-hidden border-[3px] border-emerald-600 p-1">
          <CameraView
            className="flex-1 overflow-hidden rounded-xl"
            barcodeScannerSettings={{ barcodeTypes: ["qr"] }}
            onBarcodeScanned={({ data }) => void scan(data)}
          />
        </View>
      )}
      {busy && (
        <Text className="mt-4 text-center text-sm font-semibold text-slate-500">
          Verifying identity...
        </Text>
      )}
      {!!message && (
        <Text className="status-success mt-4 text-sm font-semibold">
          {message}
        </Text>
      )}
    </SharedPageShell>
  );
}
