// app/(onboarding)/reasons.tsx
import { useEffect, useState } from "react";
import { View, Text, StyleSheet, TextInput, Pressable, FlatList, Alert } from "react-native";
import { useRouter } from "expo-router";
import { useStore } from "../../lib/store";

export default function OnbReasons() {
  const router = useRouter();
  const {
    activeHabits, currentHabitId, setCurrentHabit,
    reasons, addReason, deleteReason,
    setOnboarded
  } = useStore();

  const [draft, setDraft] = useState("");

  useEffect(() => {
    // Ensure we have at least one habit active
    if (activeHabits.length === 0) {
      router.replace("/(onboarding)/habits-select");
    }
  }, [activeHabits.length, router]);

  const done = async () => {
    if (reasons.length === 0) {
      Alert.alert("Add at least one reason", "You can always add more later.");
      return;
    }
    await setOnboarded();
    router.replace("/(tabs)/home");
  };

  const current = activeHabits.find(h => h.id === currentHabitId) || activeHabits[0];

  return (
    <View style={s.wrap}>
      <Text style={s.h1}>Your reasons</Text>
      <Text style={s.body}>We’ll use these in reminders when it counts.</Text>

      <View style={s.card}>
        <Text style={s.cardTitle}>Which habit?</Text>
        <View style={s.rowWrap}>
          {activeHabits.map(h => (
            <Pressable key={h.id} style={[s.chip, h.id === currentHabitId && s.chipActive]} onPress={() => setCurrentHabit(h.id)}>
              <Text style={[s.chipTxt, h.id === currentHabitId && s.chipTxtActive]}>{h.name}</Text>
            </Pressable>
          ))}
        </View>
      </View>

      <View style={s.card}>
        <Text style={s.cardTitle}>Add a reason for {current?.name}</Text>
        <TextInput
          value={draft}
          onChangeText={setDraft}
          placeholder="e.g., Mornings are better when I stick to the plan"
          placeholderTextColor="#777"
          style={s.input}
        />
        <Pressable style={s.primary} onPress={async () => { if (draft.trim()) { await addReason(draft); setDraft(""); }}}>
          <Text style={s.primaryTxt}>Save reason</Text>
        </Pressable>

        <FlatList
          data={reasons}
          keyExtractor={(r) => String(r.id)}
          renderItem={({ item }) => (
            <View style={s.reasonRow}>
              <Text style={s.reasonTxt}>• {item.text}</Text>
              <Pressable style={s.deleteBtn} onPress={() => deleteReason(item.id)}>
                <Text style={s.deleteTxt}>Delete</Text>
              </Pressable>
            </View>
          )}
          ListEmptyComponent={<Text style={s.body}>No reasons yet for {current?.name}.</Text>}
          style={{ marginTop: 8 }}
        />
      </View>

      <Pressable style={s.primary} onPress={done}>
        <Text style={s.primaryTxt}>Finish</Text>
      </Pressable>
    </View>
  );
}

const s = StyleSheet.create({
  wrap: { flex: 1, backgroundColor: "#0b0b0b", padding: 20, gap: 12 },
  h1: { color: "#fff", fontSize: 22, fontWeight: "800" },
  body: { color: "#bdbdbd" },

  card: { backgroundColor: "#151515", padding: 16, borderRadius: 16, gap: 10, borderColor: "#202020", borderWidth: 1 },
  cardTitle: { color: "#eaeaea", fontSize: 16, fontWeight: "600" },

  rowWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },

  chip: { backgroundColor: "#1f1f1f", borderColor: "#2a2a2a", borderWidth: 1, borderRadius: 999, paddingVertical: 6, paddingHorizontal: 10 },
  chipActive: { backgroundColor: "#2f6df6", borderColor: "#2f6df6" },
  chipTxt: { color: "#bdbdbd", fontWeight: "600" },
  chipTxtActive: { color: "#fff" },

  input: { backgroundColor: "#1a1a1a", color: "#fff", borderRadius: 10, borderWidth: 1, borderColor: "#2a2a2a", paddingHorizontal: 12, paddingVertical: 10 },

  primary: { backgroundColor: "#2f6df6", paddingVertical: 14, borderRadius: 14, alignItems: "center" },
  primaryTxt: { color: "#fff", fontWeight: "800" },

  reasonRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, backgroundColor: '#111', padding: 10, borderRadius: 10, borderWidth: 1, borderColor: '#222', marginTop: 6 },
  reasonTxt: { color: "#eaeaea", flex: 1, marginRight: 8 },
  deleteBtn: { backgroundColor: "#333", paddingVertical: 6, paddingHorizontal: 10, borderRadius: 8 },
  deleteTxt: { color: "#fff", fontWeight: "600" },
});
