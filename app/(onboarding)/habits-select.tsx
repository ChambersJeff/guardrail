// app/(onboarding)/habits-select.tsx
import { useEffect, useState } from "react";
import { View, Text, StyleSheet, Pressable, TextInput, ScrollView, Alert } from "react-native";
import { useRouter } from "expo-router";
import { useStore } from "../../lib/store";
import type { DosingType } from "../../lib/types";

const PRESETS = [
  { key: 'alcohol', label: 'Alcohol' },
  { key: 'cannabis', label: 'Cannabis' },
  { key: 'nicotine', label: 'Nicotine' },
  { key: 'caffeine', label: 'Caffeine' },
  { key: 'snacks', label: 'Snacks / treats' },
  { key: 'screen_time', label: 'Screen time' },
  { key: 'video_games', label: 'Video games' },
  { key: 'porn', label: 'Porn' },
] as const;

export default function OnbHabits() {
  const router = useRouter();
  const { bootstrap, habits, activeHabits, addPresetHabit, setHabitActive, addCustomHabit } = useStore();

  const [customName, setCustomName] = useState("");
  const [customUnit, setCustomUnit] = useState("");
  const [customStep, setCustomStep] = useState("1");
  const [dosing, setDosing] = useState<DosingType>('count');

  useEffect(() => { bootstrap(); }, [bootstrap]);

  const togglePreset = async (key: string) => {
    const row = habits.find(h => h.type === key);
    if (!row) await addPresetHabit(key as any);
    else await setHabitActive(row.id, row.active === 1 ? false : true);
  };

  return (
    <ScrollView style={{ flex: 1, backgroundColor: "#0b0b0b" }} contentContainerStyle={{ padding: 20, gap: 12, paddingBottom: 40 }}>
      <Text style={s.h1}>Choose habits</Text>
      <Text style={s.body}>You can add or remove habits any time in Settings.</Text>

      <View style={s.card}>
        <View style={s.rowWrap}>
          {PRESETS.map(p => {
            const row = habits.find(h => h.type === p.key);
            const isActive = !!row && row.active === 1;
            return (
              <Pressable key={p.key} style={[s.preset, isActive && s.presetActive]} onPress={() => togglePreset(p.key)}>
                <Text style={[s.presetTxt, isActive && s.presetTxtActive]}>{p.label}</Text>
              </Pressable>
            );
          })}
        </View>
        <Text style={s.note}>Tap to toggle on/off.</Text>
      </View>

      <View style={s.card}>
        <Text style={s.cardTitle}>Add one custom (optional)</Text>
        <TextInput style={s.input} value={customName} onChangeText={setCustomName} placeholder="Name (e.g., Soda)" placeholderTextColor="#777" />
        <View style={s.rowWrap}>
          <Choice label="Count"    active={dosing === 'count'}    onPress={() => setDosing('count')} />
          <Choice label="Duration" active={dosing === 'duration'} onPress={() => setDosing('duration')} />
          <Choice label="Quantity" active={dosing === 'quantity'} onPress={() => setDosing('quantity')} />
          <Choice label="Boolean"  active={dosing === 'boolean'}  onPress={() => setDosing('boolean')} />
        </View>
        <TextInput style={s.input} value={customUnit} onChangeText={setCustomUnit} placeholder="Unit (e.g., minutes / mg / sessions)" placeholderTextColor="#777" />
        <TextInput style={s.input} value={customStep} onChangeText={setCustomStep} keyboardType="numeric" placeholder="Step (e.g., 1 / 15 / 50)" placeholderTextColor="#777" />
        <Pressable
          style={s.secondary}
          onPress={() => {
            const step = Number(customStep) || 1;
            if (!customName.trim()) return;
            addCustomHabit(customName, dosing, customUnit || suggestUnit(dosing), step);
            setCustomName(""); setCustomUnit(""); setCustomStep("1");
          }}
        >
          <Text style={s.secondaryTxt}>Add custom habit</Text>
        </Pressable>
      </View>

      <Pressable
        style={[s.primary, activeHabits.length === 0 && { opacity: 0.6 }]}
        onPress={() => {
          if (activeHabits.length === 0) {
            Alert.alert("Pick at least one", "Choose at least one habit to continue.");
            return;
          }
          router.push("/(onboarding)/checkin-time");
        }}
      >
        <Text style={s.primaryTxt}>Continue</Text>
      </Pressable>
    </ScrollView>
  );
}

function suggestUnit(d: DosingType) {
  if (d === 'duration') return 'minutes';
  if (d === 'quantity') return 'mg';
  if (d === 'boolean') return 'times';
  return 'count';
}
function Choice({ label, active, onPress }: { label: string; active: boolean; onPress: () => void }) {
  return <Pressable onPress={onPress} style={[s.choice, active && s.choiceActive]}><Text style={[s.choiceTxt, active && s.choiceTxtActive]}>{label}</Text></Pressable>;
}

const s = StyleSheet.create({
  h1: { color: "#fff", fontSize: 22, fontWeight: "800", marginBottom: 6 },
  body: { color: "#bdbdbd" },
  note: { color: "#888" },
  card: { backgroundColor: "#151515", padding: 16, borderRadius: 16, gap: 10, borderColor: "#202020", borderWidth: 1, marginBottom: 8 },
  cardTitle: { color: "#eaeaea", fontSize: 16, fontWeight: "600" },
  rowWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  preset: { backgroundColor: "#1f1f1f", borderColor: "#2a2a2a", borderWidth: 1, borderRadius: 12, paddingVertical: 8, paddingHorizontal: 12 },
  presetActive: { backgroundColor: "#2f6df6", borderColor: "#2f6df6" },
  presetTxt: { color: "#bdbdbd", fontWeight: "600" },
  presetTxtActive: { color: "#fff" },
  input: { backgroundColor: "#1a1a1a", color: "#fff", borderRadius: 10, borderWidth: 1, borderColor: "#2a2a2a", paddingHorizontal: 12, paddingVertical: 10 },
  choice: { backgroundColor: "#1f1f1f", borderColor: "#2a2a2a", borderWidth: 1, borderRadius: 12, paddingVertical: 8, paddingHorizontal: 12 },
  choiceActive: { backgroundColor: "#2f6df6", borderColor: "#2f6df6" },
  choiceTxt: { color: "#bdbdbd", fontWeight: '600' },
  choiceTxtActive: { color: "#fff" },
  primary: { backgroundColor: "#2f6df6", paddingVertical: 14, borderRadius: 14, alignItems: "center", marginTop: 8 },
  primaryTxt: { color: "#fff", fontWeight: "800" },
  secondary: { backgroundColor: "#333", paddingVertical: 10, paddingHorizontal: 14, borderRadius: 12, alignItems: "center" },
  secondaryTxt: { color: "#fff", fontWeight: "700" },
});
