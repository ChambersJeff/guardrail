// app/(tabs)/history.tsx
import { useEffect, useMemo, useState, useCallback } from "react";
import { View, Text, StyleSheet, Pressable } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useFocusEffect } from "@react-navigation/native";
import { useStore } from "../../lib/store";

export default function History() {
  const {
    bootstrap, activeHabits, currentHabitId, setCurrentHabit,
    habits, getCurrentWeekRange, getCurrentWeekTotal, getTrailingDays, getStreak,
  } = useStore();

  useEffect(() => { bootstrap(); }, []);

  const [refreshKey, setRefreshKey] = useState(0);
  useFocusEffect(useCallback(() => { setRefreshKey(k => k + 1); }, []));

  const current = activeHabits.find(h => h.id === currentHabitId) || null;
  const week = useMemo(() => getCurrentWeekRange(), [currentHabitId, refreshKey]);
  const weekTotal = useMemo(() => getCurrentWeekTotal(), [currentHabitId, refreshKey]);
  const seven = useMemo(() => getTrailingDays(7), [currentHabitId, refreshKey]);
  const streak = useMemo(() => getStreak(), [currentHabitId, refreshKey]);
  const currentHabit = useMemo(() => habits.find(h => h.id === currentHabitId) || null, [habits, currentHabitId]);

  const goal = currentHabit?.weekly_goal ?? null;
  const unit = currentHabit?.unit ?? "";
  const scaleMax = Math.max(1, ...seven.map(d => d.actual || 0), ...seven.map(d => (d.limit ?? 0)));

  return (
    <SafeAreaView style={s.safe} edges={["top"]}>
      <View style={s.wrap}>
        <View style={s.headerRow}>
          <Text style={s.h1}>History</Text>
          <Pressable style={s.refreshBtn} onPress={() => setRefreshKey(k => k + 1)}>
            <Text style={s.refreshTxt}>Refresh</Text>
          </Pressable>
        </View>

        <View style={s.card}>
          <Text style={s.cardTitle}>Habit</Text>
          <View style={s.rowWrap}>
            {activeHabits.map(h => (
              <Pressable key={h.id} style={[s.chip, h.id === currentHabitId && s.chipActive]} onPress={() => { setCurrentHabit(h.id); setRefreshKey(k => k + 1); }}>
                <Text style={[s.chipTxt, h.id === currentHabitId && s.chipTxtActive]}>{h.name}</Text>
              </Pressable>
            ))}
            {activeHabits.length === 0 && <Text style={s.body}>No active habits. Add one in Habits.</Text>}
          </View>
        </View>

        {current && (
          <>
            <View style={s.card}>
              <Text style={s.cardTitle}>This week ({week.rangeLabel})</Text>
              <View style={s.rowBetween}>
                <Text style={s.body}>Total: <Text style={s.bold}>{weekTotal}</Text> {unit}</Text>
                <Text style={s.body}>Streak: <Text style={s.bold}>{streak}</Text> day{streak === 1 ? "" : "s"}</Text>
              </View>
              {goal != null ? (
                <>
                  <Progress now={weekTotal} max={goal} />
                  <Text style={s.body}>
                    Goal: {goal} {unit} • {Math.max(0, goal - weekTotal)} left
                  </Text>
                </>
              ) : (
                <Text style={s.note}>No weekly goal set.</Text>
              )}
            </View>

            <View style={s.card}>
              <Text style={s.cardTitle}>Last 7 days</Text>
              <View style={s.barsRow}>
                {seven.map((d, i) => (
                  <View key={i} style={s.barCol}>
                    <View style={[s.barBg]} />
                    {d.limit != null && scaleMax > 0 && (
                      <View style={[s.limitLine, { bottom: (d.limit / scaleMax) * 100 + '%' }]} />
                    )}
                    <View style={[s.barFill, { height: (d.actual / scaleMax) * 100 + '%' }]} />
                  </View>
                ))}
              </View>
              <View style={s.legendRow}>
                <View style={s.legendItem}><View style={s.legendBox} /><Text style={s.legendTxt}>Actual</Text></View>
                <View style={s.legendItem}><View style={s.legendLine} /><Text style={s.legendTxt}>Daily limit</Text></View>
              </View>

              {seven.map((d, i) => (
                <View key={i} style={s.dayRow}>
                  <Text style={s.dayDate}>{fmtShort(d.date)}</Text>
                  <Text style={s.dayTxt}>
                    {d.intent ? labelIntent(d.intent, d.limit, unit) : "No plan"}
                  </Text>
                  <Text style={[s.dayVal, d.onPlan === false ? s.bad : d.onPlan === true ? s.good : s.neutral]}>
                    {d.actual} {unit}{d.onPlan != null ? (d.onPlan ? " ✓" : " ✕") : ""}
                  </Text>
                </View>
              ))}
            </View>
          </>
        )}
      </View>
    </SafeAreaView>
  );
}

function Progress({ now, max }: { now: number; max: number }) {
  const pct = Math.max(0, Math.min(100, (now / Math.max(1, max)) * 100));
  return (
    <View style={s.progressWrap}>
      <View style={[s.progressFill, { width: `${pct}%` }]} />
    </View>
  );
}

function fmtShort(ds: string) {
  const [y, m, d] = ds.split('-').map(Number);
  const date = new Date(y, m - 1, d);
  return date.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
}
function labelIntent(intent: string, limit: number | null, unit: string) {
  if (intent === 'abstain') return 'Abstain';
  if (intent === 'limit' && limit != null) return `Limit ${limit} ${unit}`;
  return 'Free';
}

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: "#0b0b0b" },
  wrap: { flex: 1, padding: 20, gap: 12 },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  h1: { color: "#fff", fontSize: 22, fontWeight: "700" },
  body: { color: "#bdbdbd" },
  note: { color: "#888" },
  bold: { color: "#fff", fontWeight: "800" },

  card: { backgroundColor: "#151515", padding: 16, borderRadius: 16, gap: 12, borderColor: "#202020", borderWidth: 1 },
  cardTitle: { color: "#eaeaea", fontSize: 16, fontWeight: "600" },

  rowWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between' },

  chip: { backgroundColor: "#1f1f1f", borderColor: "#2a2a2a", borderWidth: 1, borderRadius: 999, paddingVertical: 6, paddingHorizontal: 10 },
  chipActive: { backgroundColor: "#2f6df6", borderColor: "#2f6df6" },
  chipTxt: { color: "#bdbdbd", fontWeight: "600" },
  chipTxtActive: { color: "#fff" },

  progressWrap: { height: 10, backgroundColor: "#222", borderRadius: 999, overflow: 'hidden', borderWidth: 1, borderColor: "#333" },
  progressFill: { height: '100%', backgroundColor: "#2f6df6" },

  barsRow: { height: 120, flexDirection: 'row', gap: 8, alignItems: 'flex-end', marginBottom: 8 },
  barCol: { flex: 1, height: '100%', position: 'relative', justifyContent: 'flex-end' },
  barBg: { position: 'absolute', left: 0, right: 0, bottom: 0, top: 0, backgroundColor: '#111', borderColor: '#222', borderWidth: 1, borderRadius: 8 },
  barFill: { width: '100%', backgroundColor: '#2f6df6', borderBottomLeftRadius: 8, borderBottomRightRadius: 8 },
  limitLine: { position: 'absolute', left: 0, right: 0, height: 2, backgroundColor: '#888' },

  legendRow: { flexDirection: 'row', gap: 16, alignItems: 'center' },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  legendBox: { width: 12, height: 12, backgroundColor: '#2f6df6', borderRadius: 2 },
  legendLine: { width: 16, height: 2, backgroundColor: '#888' },
  legendTxt: { color: '#bdbdbd' },

  dayRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 6, borderBottomWidth: 1, borderBottomColor: '#1f1f1f' },
  dayDate: { color: "#eaeaea", width: 150 },
  dayTxt: { color: "#bdbdbd", flex: 1 },
  dayVal: { color: "#fff", fontWeight: "700", minWidth: 90, textAlign: 'right' },
  bad: { color: "#ff6b6b" },
  good: { color: "#4cd964" },
  neutral: { color: "#eaeaea" },

  refreshBtn: { backgroundColor: "#1f1f1f", borderColor: "#2a2a2a", borderWidth: 1, paddingVertical: 6, paddingHorizontal: 10, borderRadius: 10 },
  refreshTxt: { color: "#fff", fontWeight: "700" },
});
