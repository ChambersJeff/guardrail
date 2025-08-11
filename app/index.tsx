// app/index.tsx
import { useEffect, useRef } from "react";
import { View, Text, StyleSheet, ActivityIndicator } from "react-native";
import { useRouter } from "expo-router";
import { useStore } from "../lib/store";

export default function IndexGate() {
  const { bootstrap, ready, onboarded, activeHabits } = useStore();
  const router = useRouter();
  const navigated = useRef(false);

  useEffect(() => { bootstrap(); }, [bootstrap]);

  useEffect(() => {
    if (!ready || navigated.current) return;
    navigated.current = true;

    if (!onboarded || activeHabits.length === 0) {
      router.replace("/(onboarding)/welcome");
    } else {
      router.replace("/(tabs)/home");
    }
  }, [ready, onboarded, activeHabits.length, router]);

  return (
    <View style={s.wrap}>
      <ActivityIndicator />
      <Text style={s.txt}>Loading…</Text>
    </View>
  );
}

const s = StyleSheet.create({
  wrap: { flex: 1, backgroundColor: "#0b0b0b", alignItems: "center", justifyContent: "center" },
  txt: { color: "#bdbdbd", marginTop: 10 },
});
