import * as Notifications from "expo-notifications";
import Constants from "expo-constants";
import { Platform } from "react-native";
import { doc, serverTimestamp, setDoc } from "firebase/firestore";
import { db } from "../firebaseConfig";
import { TENANT_ID } from "../config/tenant";

Notifications.setNotificationHandler({ handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: true }) });

export async function registerPushNotifications(userId: string) {
  if (Platform.OS === "web") return;
  const existing = await Notifications.getPermissionsAsync();
  let permission = existing.status;
  if (permission !== "granted") permission = (await Notifications.requestPermissionsAsync()).status;
  if (permission !== "granted") return;
  const projectId = Constants.expoConfig?.extra?.eas?.projectId || Constants.easConfig?.projectId;
  const token = (await Notifications.getExpoPushTokenAsync(projectId ? { projectId } : undefined)).data;
  const platform = Platform.OS;
  await setDoc(doc(db, "deviceTokens", `${userId}_${platform}`), { tenantId: TENANT_ID, userId, token, platform, enabled: true, updatedAt: serverTimestamp() }, { merge: true });
}
