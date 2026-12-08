import { Stack, usePathname, useRouter } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { AppState, Text, TextInput, View, type AppStateStatus } from "react-native";
import { useCallback, useEffect, useRef, type ReactNode } from "react";
import { useFonts } from "expo-font";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { AuthProvider, useAuth } from "../src/contexts/AuthContext";
import { SyncProvider } from "../src/contexts/SyncContext";
import { PushNotificationBridge } from "../src/components/PushNotificationBridge";
import "../global.css";

const defaultTextStyle = { fontFamily: "Inter", fontSize: 17, lineHeight: 27, letterSpacing: 0.1 };
const fieldTextStyle = { fontFamily: "Inter", fontSize: 16, lineHeight: 24, letterSpacing: 0.05 };
(Text as typeof Text & { defaultProps?: { style?: typeof defaultTextStyle } }).defaultProps = { style: defaultTextStyle };
(TextInput as typeof TextInput & { defaultProps?: { style?: typeof fieldTextStyle } }).defaultProps = { style: fieldTextStyle };
const interFonts = {
  Inter: require("../assets/fonts/Inter-Regular.ttf"),
  InterMedium: require("../assets/fonts/Inter-Medium.ttf"),
  InterSemiBold: require("../assets/fonts/Inter-SemiBold.ttf"),
  InterBold: require("../assets/fonts/Inter-Bold.ttf"),
};

function RouteGuard() {
  const pathname = usePathname();
  const router = useRouter();
  const { user, role, loading } = useAuth();

  useEffect(() => {
    if (loading || pathname === "/") return;

    if (!user && pathname !== "/signup") {
      router.replace("/");
      return;
    }

    const section = pathname.split("/").filter(Boolean)[0];
    const allowed =
      section === "admin"
        ? role === "admin" || role === "superadmin"
        : section === "superadmin"
          ? role === "superadmin" || (role === "admin" && pathname === "/superadmin/accounts")
          : section === "teacher"
            ? role === "teacher" || role === "admin" || role === "superadmin"
            : section === "student"
              ? role === "student"
              : section === "parent"
                ? role === "parent"
                : section === "staff"
                  ? role === "staff"
                  : true;

    if (!allowed) router.replace("/");
  }, [loading, pathname, role, router, user]);

  return null;
}

const INACTIVITY_TIMEOUT_MS = 3 * 60 * 1000;

function InactivityGuard({ children }: { children: ReactNode }) {
  const { user, logout } = useAuth();
  const lastActivityAt = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const loggingOut = useRef(false);

  const clearTimer = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
  }, []);

  const scheduleLogout = useCallback(() => {
    clearTimer();
    if (!user) return;
    const remaining = Math.max(0, INACTIVITY_TIMEOUT_MS - (Date.now() - lastActivityAt.current));
    timer.current = setTimeout(() => {
      if (Date.now() - lastActivityAt.current >= INACTIVITY_TIMEOUT_MS && !loggingOut.current) {
        loggingOut.current = true;
        void logout().finally(() => {
          loggingOut.current = false;
        });
      }
    }, remaining);
  }, [clearTimer, logout, user]);

  const recordActivity = useCallback(() => {
    if (!user || loggingOut.current) return;
    lastActivityAt.current = Date.now();
    scheduleLogout();
  }, [scheduleLogout, user]);

  useEffect(() => {
    if (!user) {
      clearTimer();
      return;
    }
    lastActivityAt.current = Date.now();
    scheduleLogout();
    return clearTimer;
  }, [clearTimer, scheduleLogout, user]);

  useEffect(() => {
    const subscription = AppState.addEventListener("change", (nextState: AppStateStatus) => {
      if (!user) return;
      if (nextState === "active") {
        if (Date.now() - lastActivityAt.current >= INACTIVITY_TIMEOUT_MS) {
          void logout();
        } else {
          scheduleLogout();
        }
      } else {
        scheduleLogout();
      }
    });
    return () => subscription.remove();
  }, [logout, scheduleLogout, user]);

  return <View className="flex-1" onTouchStart={recordActivity}>{children}</View>;
}

export default function RootLayout() {
  const [fontsLoaded] = useFonts(interFonts);
  if (!fontsLoaded) return null;
  return (
    <AuthProvider>
      <SyncProvider>
        <PushNotificationBridge />
        <SafeAreaProvider>
          <StatusBar style="light" />
          <InactivityGuard>
            <RouteGuard />
            <Stack screenOptions={{ headerShown: false }} />
          </InactivityGuard>
        </SafeAreaProvider>
      </SyncProvider>
    </AuthProvider>
  );
}
