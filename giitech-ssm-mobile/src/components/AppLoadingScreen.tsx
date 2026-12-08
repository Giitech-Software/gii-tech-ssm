import { useEffect, useRef } from "react";
import { Animated, Easing, Image, Text, View } from "react-native";

export default function AppLoadingScreen() {
  const progress = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.timing(progress, { toValue: 1, duration: 5000, easing: Easing.linear, useNativeDriver: false }).start();
  }, [progress]);

  return (
    <View className="relative flex-1 items-center justify-center overflow-hidden bg-blue-50 px-5">
      <View className="absolute -inset-24 rotate-[-42deg] bg-blue-500/20" />
      <View className="absolute -inset-24 -translate-x-36 rotate-[-42deg] bg-blue-600/25" />
      <View className="absolute -inset-24 translate-x-40 rotate-[-42deg] bg-blue-400/20" />
      <View className="absolute inset-0 bg-white/60" />
      <View className="w-full max-w-xl -translate-y-[12%] items-center">
        <Image source={require("../../assets/images/icon.png")} accessibilityLabel="ASTEM SSM logo" className="mb-3 h-24 w-24" resizeMode="contain" />
        <Text className="rounded-full bg-blue-700 px-6 py-2 text-center text-xl font-black text-white">Welcome to</Text>
        <Text className="mt-5 text-center text-[52px] font-black leading-[54px] tracking-[-3px] text-blue-800">The Smart</Text>
        <Text className="text-center text-[50px] font-black leading-[54px] tracking-[-3px] text-amber-500">School Manager</Text>
        <View className="mt-12 h-6 w-full overflow-hidden rounded-full border-[3px] border-blue-100 bg-slate-200 shadow-sm">
          <Animated.View className="h-full rounded-full bg-blue-600" style={{ width: progress.interpolate({ inputRange: [0, 1], outputRange: ["0%", "100%"] }) }} />
        </View>
        <View className="mt-12 w-full items-center border-t border-blue-800/20 pt-3">
          <Text className="text-center text-sm font-bold tracking-wide text-slate-700">M&apos;Salem School Complex, all rights reserved.</Text>
          <Text className="mt-1 text-center text-xs italic text-slate-500">Powered by <Text className="font-extrabold not-italic text-blue-800">ASTEM Software Lab.</Text></Text>
        </View>
      </View>
      <Text className="sr-only">Loading your role dashboard</Text>
    </View>
  );
}
