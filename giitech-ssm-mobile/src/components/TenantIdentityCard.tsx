import { Image, Text, View } from "react-native";
import { useAuth } from "../contexts/AuthContext";

export function TenantIdentityCard() {
  const { tenantName, tenantCode, tenantLogoUrl, role } = useAuth();
  return (
    <View className="mb-4 flex-row items-center rounded-2xl border-[3px] border-blue-100 bg-blue-50 px-4 py-3">
      {tenantLogoUrl && (
        <View className="mr-3 h-11 w-11 overflow-hidden rounded-xl bg-white">
          <Image source={{ uri: tenantLogoUrl }} className="h-full w-full" resizeMode="contain" />
        </View>
      )}
      <View className="flex-1">
        <Text className="text-base font-extrabold text-slate-900">
          {tenantName || "School workspace"} • {tenantCode || "Tenant"}
        </Text>
        <Text className="mt-1 text-xs text-slate-600">{role || "User"}</Text>
      </View>
    </View>
  );
}
