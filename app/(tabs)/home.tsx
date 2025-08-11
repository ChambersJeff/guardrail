// app/(tabs)/home.tsx
import { View, Text, Pressable, StyleSheet, Alert } from "react-native";
import { useEffect } from "react";
import { useStore } from "../../lib/store";
import { ensurePushPermission, scheduleDailyCheckIn, scheduleTestNotification, cancelAllScheduled } from "../../lib/notify";

export default function Home() {
  const { bootstrap, activeHabits, currentHabitId, setCurrentHabit, today, todayTotal, logAmount } = useStore();

  useEffect(() => {
    bootstrap();
  }, [bootstrap]);

  const current = activeHabits.find(h => h.id === currentHabitId) || null;

  return (
    <View style={s.wrap}>
      <Text style={s.title}>Guardrail</Text>
      <Text style={s.subtitle}>Your day, on your terms.</Text>

      {activeHabits.length === 0 ? (
        <View style={s.card}><Text style={s.body}>No habits are active. Go to the Habits tab to add one.</Text></View>
      ) : (
        <>
          <View style={s.card}>
            <Text style={s.cardTitle}>Current habit</Text>
            <View style={s.rowWrap}>
              {activeHabits.map(h => (
                <Pressable key={h.id} style={[s.chip, h.id === currentHabitId && s.chipActive]} onPress={() => setCurrentHabit(h.id)}>
                  <Text style={[s.chipTxt, h.id === currentHabitId && s.chipTxtActive]}>{h.name}</Text>
                </Pressable>
              ))}
            </View>

            <Text style={s.note}>
              {today
                ? today.intent === 'abstain'
                  ? `Plan: Abstain`
                  : today.intent === 'limit'
                    ? `Plan: Up to ${today.limit_number} ${current?.unit || ''}`
                    : `Plan: Free`
                : 'No plan set yet'}
            </Text>
            <Text style={s.note}>Logged today: {todayTotal} {current?.unit || ''}</Text>

            {current && (
              <Pressable style={s.button} onPress={() => logAmount()}>
                <Text style={s.buttonText}>
                  {current.dosing_type === 'count' ? `Log +${current.step} ${current.unit}`
                  : current.dosing_type === 'duration' ? `Log +${current.step} ${current.unit}`
                  : current.dosing_type === 'quantity' ? `Log +${current.step} ${current.unit}`
                  : `Mark occurred`}
                </Text>
              </Pressable>
            )}
          </View>
        </>
      )}

      <View style={s.card}>
        <Text style={s.cardTitle}>Notifications</Text>

        <Pressable style={s.button} onPress={async () => {
          const ok = await ensurePushPermission();
          Alert.alert(ok ? "Enabled" : "Permission needed", ok ? "Notifications are enabled." : "Turn on notifications in Settings.");
        }}>
          <Text style={s.buttonText}>Enable notifications</Text>
        </Pressable>

        <Pressable style={s.button} onPress={scheduleTestNotification}>
          <Text style={s.buttonText}>Send test notification</Text>
        </Pressable>

        <Pressable style={s.button} onPress={() => scheduleDailyCheckIn(9, 0)}>
          <Text style={s.buttonText}>Schedule daily check-in (9:00)</Text>
        </Pressable>

        <Pressable style={[s.button, s.buttonSecondary]} onPress={cancelAllScheduled}>
          <Text style={s.buttonText}>Cancel all scheduled</Text>
        </Pressable>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  wrap: { flex: 1, backgroundColor: "#0b0b0b", padding: 20, gap: 12 },
  title: { color: "#fff", fontSize: 28, fontWeight: "700", marginTop: 8 },
  subtitle: { color: "#bdbdbd", fontSize: 14, marginBottom: 8 },
  card: { backgroundColor: "#151515", padding: 16, borderRadius: 16, gap: 12, borderColor: "#202020", borderWidth: 1 },
  cardTitle: { color: "#eaeaea", fontSize: 16, fontWeight: "600", marginBottom: 4 },
  button: { backgroundColor: "#2f6df6", paddingVertical: 12, borderRadius: 12, alignItems: "center" },
  buttonSecondary: { backgroundColor: "#444" },
  buttonText: { color: "#fff", fontWeight: "600" },
  note: { color: "#bdbdbd" },
  rowWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { backgroundColor: "#1f1f1f", borderColor: "#2a2a2a", borderWidth: 1, borderRadius: 999, paddingVertical: 6, paddingHorizontal: 10 },
  chipActive: { backgroundColor: "#2f6df6", borderColor: "#2f6df6" },
  chipTxt: { color: "#bdbdbd", fontWeight: "600" },
  chipTxtActive: { color: "#fff" },
});
