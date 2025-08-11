// app/(tabs)/checkin.tsx
import { useEffect, useState } from "react";
import { View, Text, StyleSheet, Pressable, Platform, Alert } from "react-native";
import * as Haptics from "expo-haptics";
import DateTimePicker, { AndroidEvent } from "@react-native-community/datetimepicker";
import { SafeAreaView } from "react-native-safe-area-context";
import { useStore } from "../../lib/store";
import type { Intent } from "../../lib/types";

export default function CheckIn() {
  const {
    bootstrap, activeHabits, currentHabitId, setCurrentHabit,
    today, setTodayPlan,
    reminderTimes, addReminderTime, removeReminderTime,
    ydayPlan, ydayActual, loadYesterday, saveYesterday
  } = useStore();

  const current = activeHabits.find(h => h.id === currentHabitId) || null;

  // Today plan UI
  const [intent, setIntent] = useState<Intent>('abstain');
  const [limit, setLimit] = useState<number>(2);
  const [hydrated, setHydrated] = useState(false);

  // Yesterday editor
  const [yActual, setYActual] = useState<number>(0);
  const [savedFlash, setSavedFlash] = useState(false);

  // Time picker
  const [showPicker, setShowPicker] = useState(false);
  const [pickerDate, setPickerDate] = useState<Date>(nextQuarterHour(new Date()));

  // Boot once
  useEffect(() => { bootstrap(); }, []);

  // When switching habits, reload yesterday & re-hydrate plan UI
  useEffect(() => { loadYesterday(); setHydrated(false); }, [currentHabitId]);

  // Pull store’s yesterday actual into editor
  useEffect(() => { setYActual(ydayActual); }, [ydayActual]);

  // Hydrate today's plan once per day/habit
  useEffect(() => {
    if (!today || hydrated) return;
    const step = current?.step ?? 1;
    const base = today.limit_number ?? defaultLimitFor(current?.dosing_type, step);
    setIntent(today.intent);
    setLimit(roundToStepMin(base, step, step)); // enforce >= step for today's limit
    setHydrated(true);
  }, [today, hydrated, current?.dosing_type, current?.step]);

  const step = current?.step ?? 1;
  const unit = current?.unit ?? '';

  // Today plan actions
  const dec = () => setLimit(prev => roundToStepMin(prev - step, step, step));
  const inc = () => setLimit(prev => roundToStepMin(prev + step, step, step));

  // Yesterday actions (allow 0)
  const yDec = () => setYActual(prev => Math.max(0, prev - step));
  const yInc = () => setYActual(prev => prev + step);

  const savePlan = async () => {
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    await setTodayPlan(intent, intent === 'limit' ? limit : null);
  };

  const doSaveYesterday = async () => {
    try {
      await saveYesterday(yActual);     // writes corrected total
      await loadYesterday();            // re-pulls so UI reflects the saved number
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setSavedFlash(true);
      setTimeout(() => setSavedFlash(false), 1200);
    } catch (e: any) {
      console.error("saveYesterday failed:", e);
      Alert.alert("Save failed", String(e?.message ?? e ?? "Unknown error"));
    }
  };

  // Reminder picker helpers
  const openPicker = () => { setPickerDate(nextQuarterHour(new Date())); setShowPicker(true); };
  const closePicker = () => setShowPicker(false);
  const addPickedTime = async (date: Date) => {
    const r = roundTo15(date);
    const minuteOfDay = r.getHours() * 60 + r.getMinutes();
    await addReminderTime(minuteOfDay);
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  };
  const onAndroidTimeChange = async (event: AndroidEvent, date?: Date) => {
    setShowPicker(false);
    if (event.type === "set" && date) await addPickedTime(date);
  };

  return (
    <SafeAreaView style={s.safe} edges={["top"]}>
      <View style={s.wrap}>
        <Text style={s.h1}>Morning Check-in</Text>
        <Text style={s.body}>Review yesterday, set today’s plan, and add reminders.</Text>

        {/* Habit selector */}
        <View style={s.card}>
          <Text style={s.cardTitle}>Habits</Text>
          <View style={s.rowWrap}>
            {activeHabits.map(h => (
              <Pressable key={h.id} style={[s.chip, h.id === currentHabitId && s.chipActive]} onPress={() => setCurrentHabit(h.id)}>
                <Text style={[s.chipTxt, h.id === currentHabitId && s.chipTxtActive]}>{h.name}</Text>
              </Pressable>
            ))}
            {activeHabits.length === 0 && <Text style={s.body}>No active habits. Add one in the Habits tab.</Text>}
          </View>
        </View>

        {current && (
          <>
            {/* Yesterday review */}
            <View style={s.card}>
              <Text style={s.cardTitle}>Yesterday — {current.name}</Text>
              <Text style={s.body}>
                {ydayPlan
                  ? ydayPlan.intent === 'abstain'
                    ? "Planned: Abstain"
                    : ydayPlan.intent === 'limit'
                      ? `Planned: up to ${ydayPlan.limit_number ?? 0} ${unit}`
                      : "Planned: Free"
                  : "No plan saved yesterday"}
              </Text>

              <View style={[s.row, { justifyContent: 'flex-start', gap: 12 }]}>
                <Pressable style={s.stepBtn} onPress={yDec}><Text style={s.stepTxt}>−</Text></Pressable>
                <Text style={s.limitNum}>{yActual}</Text>
                <Text style={s.unitTxt}>{unit}</Text>
                <Pressable style={s.stepBtn} onPress={yInc}><Text style={s.stepTxt}>+</Text></Pressable>
              </View>

              <Pressable style={s.primary} onPress={doSaveYesterday}>
                <Text style={s.primaryTxt}>{savedFlash ? "Saved ✓" : "Save yesterday’s total"}</Text>
              </Pressable>
            </View>

            {/* Today’s plan */}
            <View style={s.card}>
              <Text style={s.cardTitle}>Today’s plan ({current.name})</Text>
              <View style={s.row}>
                <Choice label="Abstain" active={intent === 'abstain'} onPress={() => setIntent('abstain')} />
                <Choice label="Limit"   active={intent === 'limit'}   onPress={() => setIntent('limit')} />
                <Choice label="Free"    active={intent === 'free'}    onPress={() => setIntent('free')} />
              </View>
              {intent === 'limit' && (
                <View style={[s.row, { justifyContent: 'center', gap: 16 }]}>
                  <Pressable style={s.stepBtn} onPress={dec}><Text style={s.stepTxt}>−</Text></Pressable>
                  <Text style={s.limitNum}>{limit}</Text>
                  <Text style={s.unitTxt}>{unit}</Text>
                  <Pressable style={s.stepBtn} onPress={inc}><Text style={s.stepTxt}>+</Text></Pressable>
                </View>
              )}
              <Pressable style={s.primary} onPress={savePlan}>
                <Text style={s.primaryTxt}>Save today’s plan</Text>
              </Pressable>
            </View>

            {/* Reminder times */}
            <View style={s.card}>
              <Text style={s.cardTitle}>Reminder times (today)</Text>
              <Text style={s.body}>We’ll remind you of today’s plan at these times.</Text>
              <View style={s.rowWrap}>
                {reminderTimes.map(m => (
                  <Pressable key={m} style={s.pill} onPress={() => removeReminderTime(m)}>
                    <Text style={s.pillTxt}>{fmtAMPM(m)}</Text>
                    <Text style={s.pillDel}> ×</Text>
                  </Pressable>
                ))}
                {reminderTimes.length === 0 && <Text style={s.body}>No times yet. Add one below.</Text>}
              </View>

              <View style={s.row}>
                <Pressable style={s.secondary} onPress={openPicker}>
                  <Text style={s.secondaryTxt}>Pick a time</Text>
                </Pressable>
                <View style={s.rowWrap}>
                  {[16 * 60, 19 * 60, 21 * 60].map(m => (
                    <Pressable key={m} style={s.choice} onPress={() => addReminderTime(m)}>
                      <Text style={s.choiceTxt}>{fmtAMPM(m)}</Text>
                    </Pressable>
                  ))}
                </View>
              </View>
            </View>
          </>
        )}

        {showPicker && (
          Platform.OS === 'android' ? (
            <DateTimePicker value={pickerDate} mode="time" is24Hour={false} onChange={onAndroidTimeChange} />
          ) : (
            <View style={s.overlay}>
              <View style={s.sheet}>
                <Text style={s.sheetTitle}>Pick a time</Text>
                <DateTimePicker
                  value={pickerDate}
                  mode="time"
                  onChange={(_, d) => d && setPickerDate(roundTo15(d))}
                  minuteInterval={15}
                />
                <View style={[s.row, { justifyContent: 'flex-end' }]}>
                  <Pressable style={[s.secondary, { marginRight: 8 }]} onPress={closePicker}>
                    <Text style={s.secondaryTxt}>Cancel</Text>
                  </Pressable>
                  <Pressable style={s.primary} onPress={async () => { await addPickedTime(pickerDate); closePicker(); }}>
                    <Text style={s.primaryTxt}>Add {fmtAMPM(pickerDate.getHours() * 60 + pickerDate.getMinutes())}</Text>
                  </Pressable>
                </View>
              </View>
            </View>
          )
        )}
      </View>
    </SafeAreaView>
  );
}

// Helpers
function defaultLimitFor(d?: string, step?: number) {
  if (d === 'duration') return (step ?? 15) * 2;
  if (d === 'quantity') return (step ?? 50) * 4;
  return step ?? 1;
}
function roundToStepMin(n: number, step: number, min: number) {
  const s = step || 1;
  const rounded = Math.round(n / s) * s;
  return Math.max(min, rounded);
}
function roundTo15(date: Date) {
  const d = new Date(date);
  let h = d.getHours();
  let m = d.getMinutes();
  let r = Math.round(m / 15) * 15;
  if (r === 60) { r = 0; h = (h + 1) % 24; }
  d.setHours(h, r, 0, 0);
  return d;
}
function nextQuarterHour(now: Date) {
  const d = new Date(now);
  let m = d.getMinutes();
  let r = Math.ceil((m + 1) / 15) * 15;
  let h = d.getHours();
  if (r >= 60) { r = 0; h = (h + 1) % 24; }
  d.setHours(h, r, 0, 0);
  return d;
}
function fmtAMPM(totalMin: number) {
  const h24 = Math.floor(totalMin / 60);
  const m = totalMin % 60;
  const h12 = ((h24 + 11) % 12) + 1;
  const ampm = h24 < 12 ? 'AM' : 'PM';
  return `${h12}:${m.toString().padStart(2,'0')} ${ampm}`;
}

function Choice({ label, active, onPress }: { label: string; active: boolean; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={[s.choice, active && s.choiceActive]}>
      <Text style={[s.choiceTxt, active && s.choiceTxtActive]}>{label}</Text>
    </Pressable>
  );
}

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: "#0b0b0b" },
  wrap: { flex: 1, padding: 20, gap: 12 },
  h1: { color: "#fff", fontSize: 22, fontWeight: "700", marginBottom: 6 },
  body: { color: "#bdbdbd" },

  card: { backgroundColor: "#151515", padding: 16, borderRadius: 16, gap: 12, borderColor: "#202020", borderWidth: 1 },
  cardTitle: { color: "#eaeaea", fontSize: 16, fontWeight: "600" },

  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  rowWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },

  chip: { backgroundColor: "#1f1f1f", borderColor: "#2a2a2a", borderWidth: 1, borderRadius: 999, paddingVertical: 6, paddingHorizontal: 10 },
  chipActive: { backgroundColor: "#2f6df6", borderColor: "#2f6df6" },
  chipTxt: { color: "#bdbdbd", fontWeight: "600" },
  chipTxtActive: { color: "#fff" },

  choice: { backgroundColor: "#1f1f1f", borderColor: "#2a2a2a", borderWidth: 1, borderRadius: 12, paddingVertical: 8, paddingHorizontal: 12 },
  choiceActive: { backgroundColor: "#2f6df6", borderColor: "#2f6df6" },
  choiceTxt: { color: "#bdbdbd", fontWeight: '600' },
  choiceTxtActive: { color: "#fff" },

  stepBtn: { width: 40, height: 40, borderRadius: 12, backgroundColor: "#1f1f1f", alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: "#2a2a2a" },
  stepTxt: { color: "#fff", fontSize: 22, fontWeight: '700' },
  limitNum: { color: "#fff", fontSize: 22, fontWeight: '700', minWidth: 28, textAlign: 'center' },
  unitTxt: { color: "#bdbdbd", fontSize: 16, fontWeight: "600" },

  primary: { backgroundColor: "#2f6df6", paddingVertical: 12, borderRadius: 12, alignItems: "center" },
  primaryTxt: { color: "#fff", fontWeight: "700" },
  secondary: { backgroundColor: "#333", paddingVertical: 10, paddingHorizontal: 14, borderRadius: 12, alignItems: "center" },
  secondaryTxt: { color: "#fff", fontWeight: "600" },

  pill: { flexDirection: 'row', alignItems: 'center', backgroundColor: "#1f1f1f", borderColor: "#2a2a2a", borderWidth: 1, borderRadius: 999, paddingVertical: 6, paddingHorizontal: 10 },
  pillTxt: { color: "#fff", fontWeight: "600" },
  pillDel: { color: "#bbb", fontWeight: "800" },

  overlay: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.5)', alignItems: 'center', justifyContent: 'center' },
  sheet: { width: '90%', backgroundColor: '#151515', borderRadius: 16, padding: 16, gap: 12, borderWidth: 1, borderColor: '#202020' },
  sheetTitle: { color: '#fff', fontSize: 16, fontWeight: '700' },
});
