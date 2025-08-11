// app/(onboarding)/welcome.tsx
import { View, Text, StyleSheet, Pressable } from "react-native";
import { useRouter } from "expo-router";

export default function Welcome() {
  const router = useRouter();
  return (
    <View style={s.wrap}>
      <Text style={s.h1}>Welcome to Guardrail</Text>
      <Text style={s.body}>
        Pick a few habits to regulate, set your daily check-in, and add a couple reasons that matter to you.
      </Text>
      <Pressable style={s.primary} onPress={() => router.push("/(onboarding)/habits-select")}>
        <Text style={s.primaryTxt}>Get started</Text>
      </Pressable>
    </View>
  );
}

const s = StyleSheet.create({
  wrap: { flex: 1, backgroundColor: "#0b0b0b", padding: 24, gap: 14, justifyContent: "center" },
  h1: { color: "#fff", fontSize: 28, fontWeight: "800" },
  body: { color: "#bdbdbd", fontSize: 16 },
  primary: { backgroundColor: "#2f6df6", paddingVertical: 14, borderRadius: 14, alignItems: "center", marginTop: 12 },
  primaryTxt: { color: "#fff", fontWeight: "800" },
});
