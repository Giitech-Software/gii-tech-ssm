import { ActivityIndicator, Pressable, Text, View } from "react-native";

type StudentDataStateProps = {
  error: string;
  loading: boolean;
  offline: boolean;
  onRefresh: () => void;
};

export function StudentDataState({
  error,
  loading,
  offline,
  onRefresh,
}: StudentDataStateProps) {
  return (
    <View className="mt-5">
      <View className="flex-row items-center justify-between">
        <Text className="text-sm font-semibold text-slate-500">
          {offline ? "Saved offline snapshot" : "Latest school records"}
        </Text>
        <Pressable
          className="btn-secondary active:bg-slate-50"
          disabled={loading}
          onPress={onRefresh}
        >
          {loading ? (
            <ActivityIndicator size="small" color="#075985" />
          ) : (
            <Text className="text-sm font-bold text-primary">Refresh</Text>
          )}
        </Pressable>
      </View>
      {loading && (
        <View className="surface mt-4 flex-row items-center justify-center p-4">
          <ActivityIndicator size="small" color="#075985" />
          <Text className="ml-2 text-sm font-semibold text-slate-500">
            Loading...
          </Text>
        </View>
      )}
      {offline && (
        <Text className="status-warning mt-4 text-sm font-semibold">
          You are viewing data saved during your last successful connection.
        </Text>
      )}
      {!!error && (
        <Text className="status-danger mt-4 text-sm font-semibold">
          {error}
        </Text>
      )}
    </View>
  );
}
