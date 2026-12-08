import { useEffect, useState } from "react";
import { Pressable, Text, View } from "react-native";
import QRCode from "react-native-qrcode-svg";
import { AdminPageShell } from "../../src/components/AdminPageShell";
import {
  fetchAdminDirectory,
  type AdminDirectoryData,
} from "../../src/services/adminService";
import { staffIdentityPayload } from "../../src/services/adminSecurityService";
import { useAuth } from "../../src/contexts/AuthContext";
export default function StaffQrPage() {
  const { user } = useAuth();
  const [directory, setDirectory] = useState<AdminDirectoryData | null>(null);
  const [selected, setSelected] = useState<string>("");
  useEffect(() => {
    void fetchAdminDirectory(user?.uid || "").then((result) =>
      setDirectory(result.data),
    );
  }, [user]);
  const staff = directory?.staff || [];
  const item = staff.find((value) => value.id === selected);
  return (
    <AdminPageShell
      title="Staff QR identity"
      subtitle="Generate staff identity cards for QR attendance verification."
    >
      <View className="mt-5 flex-row flex-wrap">
        {staff.map((value) => (
          <Pressable
            key={value.id}
            onPress={() => setSelected(value.id)}
            className={`mb-2 mr-2 rounded-full px-4 py-3 ${selected === value.id ? "bg-primary" : "bg-white"}`}
          >
            <Text
              className={`font-bold ${selected === value.id ? "text-white" : "text-slate-700"}`}
            >
              {value.displayName}
            </Text>
          </Pressable>
        ))}
      </View>
      {item ? (
        <View className="mt-5 items-center rounded-3xl border-[3px] border-emerald-600 bg-white p-6">
          <Text className="text-xs font-bold uppercase tracking-widest text-white">
            ASTEM-SSM staff identity
          </Text>
          <Text className="mt-4 text-2xl font-black text-slate-900">
            {item.displayName}
          </Text>
          <Text className="mt-1 text-sm font-bold text-slate-500">
            {item.teacherId || item.id}
          </Text>
          <View className="mt-6 rounded-2xl border-[3px] border-violet-600 p-4">
            <QRCode
              backgroundColor="#ffffff"
              color="#0f172a"
              size={220}
              value={staffIdentityPayload(item.teacherId || item.id, item.id)}
            />
          </View>
          <Text className="mt-4 text-center text-xs text-slate-500">
            For staff attendance verification only.
          </Text>
        </View>
      ) : (
        <Text className="mt-8 text-center text-sm text-slate-500">
          Select a staff member.
        </Text>
      )}
    </AdminPageShell>
  );
}
