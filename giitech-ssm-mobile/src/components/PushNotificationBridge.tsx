import { useEffect } from "react";
import { useRouter } from "expo-router";
import * as Notifications from "expo-notifications";
import { useAuth } from "../contexts/AuthContext";
import { registerPushNotifications } from "../services/pushNotificationService";

export function PushNotificationBridge() {
  const { user } = useAuth();
  const router = useRouter();
  useEffect(() => { if (user?.uid) void registerPushNotifications(user.uid).catch(() => undefined); }, [user?.uid]);
  useEffect(() => { const subscription = Notifications.addNotificationResponseReceivedListener((response) => { const route = response.notification.request.content.data?.route; if (typeof route === "string" && route.startsWith("/")) router.push(route as never); }); return () => subscription.remove(); }, [router]);
  return null;
}
