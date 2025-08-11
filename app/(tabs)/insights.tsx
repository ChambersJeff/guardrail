// app/(tabs)/insights.tsx
import { useEffect, useMemo, useState } from "react";
import { View, Text, StyleSheet, Pressable } from "react-native";
import { useStore } from "../../lib/store";

export default function Insights() {
  const {
    bootstrap, activeHabits, currentHabitId, setCurrentHabit,
    habits, getTrailingDays, getCurrentWeekRange, getCurrentWeekTotal, getStreak,
  } = useStore();

  useEffect(() => { bootstrap(); }, [bootstrap]);

  const [refreshKey, setRefreshKey] = useState(0);
  const current = activeHabits.find(h => h.id === currentHabitId) || null;
  const unit = current?.unit ?? "";
  const goal = current?.weekly_goal ?? null;

  // Core aggregates
  const week = useMemo(() => getCurrentWeekRange(), [currentHabitId, refreshKey]);
  const weekTotal = useMemo(() => getCurrentWeekTotal(), [currentHabitId, refreshKey]);
  const last7 = useMemo(() => getTrailingDays(7), [currentHabitId, refreshKey]);
  const last14 = useMemo(() => getTrailingDays(14), [currentHabitId, refreshKey]);
  const last28 = useMemo(() => getTrailingDays(28), [currentHabitId, refreshKey]);
  const streak = useMemo(() => getStreak(), [currentHabitId, refreshKey]);

  // 7-day average
  const avg7 =
    last7.length ? Math.round((last7.reduce((s, d) => s + (d.actual || 0), 0) / last7.length) * 10) / 10 : 0;

  // Adherence last 14 days
  const onPlanDays = last14.filter(d => d.onPlan === true).length;
  const adherence14 = last14.length ? Math.round((onPlanDays / last14.length) * 100) : 0;

  // Group last 28 days into 4 calendar weeks (Mon–Sun)
  // We’ll just chunk into 4 groups of 7 in order (older → newer)
  const weeks4 = [];
  for (let i = 0; i < 4; i++) {
    const slice = last28.slice(i * 7, i * 7 + 7);
    const total = slice.reduce((s, d) => s + (d.actual || 0), 0);
    weeks4.push({ total });
  }
  const maxWeekly = Math.max(1, ...weeks4.map(w => w.total), goal || 0);

  return (
    <View style={s.wrap}>
      <Text style={s.h1}>Insights</Text>

      {/* Habit selector */}
      <View style={s.card}>
        <Text style={s.cardTitle}>Habit</Text>
        <View style={s.rowWrap}>
          {activeHabits.map(h => (
            <Pressable
              key={h.id}
              style={[s.chip, h.id === currentHabitId && s.chipActive]}
              onPress={() => { setCurrentHabit(h.id); setRefreshKey(k => k + 1); }}
            >
              <Text style={[s.chipTxt, h.id === currentHabitId && s.chipTxtActive]}>{h.name}</Text>
            </Pressable>
          ))}
          {activeHabits.length === 0 && <Text style={s.body}>No active habits. Add one in Habits.</Text>}
        </View>
      </View>

      {current && (
        <>
          {/* Summary cards */}
          <View style={s.rowCols}>
            <SummaryCard label="Streak" value={`${streak}d`} />
            <SummaryCard label="7-day avg" value={`${avg7} ${unit}`} />
          </View>
          <View style={s.rowCols}>
            <SummaryCard label="This week" value={`${weekTotal} ${unit}`} sub={week.rangeLabel} />
            <SummaryCard label="On-plan (14d)" value={`${adherence14}%`} />
          </View>

          {/* Weekly goal progress */}
          <View style={s.card}>
            <Text style={s.cardTitle}>Weekly goal</Text>
            {goal != null ? (
              <>
                <Progress now={weekTotal} max={goal} />
                <Text style={s.body}>
                  Goal: {goal} {unit} • {Math.max(0, goal - weekTotal)} left
                </Text>
              </>
            ) : (
              <Text style={s.note}>No weekly goal set for this habit.</Text>
            )}
          </View>

          {/* Last 4 weeks (totals) */}
          <View style={s.card}>
            <Text style={s.cardTitle}>Last 4 weeks (total per week)</Text>
            <View style={s.weeksRow}>
              {weeks4.map((w, i) => (
                <View key={i} style={s.weekCol}>
                  <View style={s.weekBg} />
                  {goal != null && maxWeekly > 0 && (
                    <View style={[s.goalLine, { bottom: `${(goal / maxWeekly) * 100}%` }]} />
                  )}
                  <View style={[s.weekFill, { height: `${(w.total / maxWeekly) * 100}%` }]} />
                  <Text style={s.weekLabel}>W{i + 1}</Text>
                </View>
              ))}
            </View>
            <View style={s.legendRow}>
              <View style={s.legendItem}><View style={s.legendBox} /><Text style={s.legendTxt}>Total</Text></View>
              {goal != null && <View style={s.legendItem}><View style={s.legendLine} /><Text style={s.legendTxt}>Goal</Text></View>}
            </View>
          </View>
        </>
      )}
    </View>
  );
}

function SummaryCard({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <View style={s.cardSmall}>
      <Text style={s.cardLabel}>{label}</Text>
      <Text style={s.cardValue}>{value}</Text>
      {sub ? <Text style={s.cardSub}>{sub}</Text> : null}
    </View>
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

const s = StyleSheet.create({
  wrap: { flex: 1, backgroundColor: "#0b0b0b", padding: 20, gap: 12 },
  h1: { color: "#fff", fontSize: 22, fontWeight: "700", marginBottom: 6 },
  body: { color: "#bdbdbd" },
  note: { color: "#888" },

  // Cards
  card: { backgroundColor: "#151515", padding: 16, borderRadius: 16, gap: 12, borderColor: "#202020", borderWidth: 1 },
  cardTitle: { color: "#eaeaea", fontSize: 16, fontWeight: "600" },

  rowWrap: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  rowCols: { flexDirection: "row", gap: 12 },

  chip: { backgroundColor: "#1f1f1f", borderColor: "#2a2a2a", borderWidth: 1, borderRadius: 999, paddingVertical: 6, paddingHorizontal: 10 },
  chipActive: { backgroundColor: "#2f6df6", borderColor: "#2f6df6" },
  chipTxt: { color: "#bdbdbd", fontWeight: "600" },
  chipTxtActive: { color: "#fff" },

  // Summary cards
  cardSmall: { flex: 1, backgroundColor: "#151515", padding: 16, borderRadius: 16, gap: 6, borderColor: "#202020", borderWidth: 1 },
  cardLabel: { color: "#bdbdbd", fontSize: 12, fontWeight: "600" },
  cardValue: { color: "#fff", fontSize: 22, fontWeight: "800" },
  cardSub: { color: "#9a9a9a", fontSize: 12 },

  // Progress
  progressWrap: { height: 10, backgroundColor: "#222", borderRadius: 999, overflow: "hidden", borderWidth: 1, borderColor: "#333" },
  progressFill: { height: "100%", backgroundColor: "#2f6df6" },

  // 4-week bars
  weeksRow: { height: 140, flexDirection: "row", gap: 10, alignItems: "flex-end", marginBottom: 6 },
  weekCol: { flex: 1, height: "100%", position: "relative", justifyContent: "flex-end", alignItems: "center" },
  weekBg: { position: "absolute", left: 0, right: 0, bottom: 0, top: 0, backgroundColor: "#111", borderColor: "#222", borderWidth: 1, borderRadius: 8 },
  weekFill: { width: "70%", backgroundColor: "#2f6df6", borderBottomLeftRadius: 8, borderBottomRightRadius: 8 },
  weekLabel: { color: "#9a9a9a", fontSize: 12, marginTop: 6 },
  goalLine: { position: "absolute", left: 0, right: 0, height: 2, backgroundColor: "#888" },

  // Legend
  legendRow: { flexDirection: "row", gap: 16, alignItems: "center" },
  legendItem: { flexDirection: "row", alignItems: "center", gap: 6 },
  legendBox: { width: 12, height: 12, backgroundColor: "#2f6df6", borderRadius: 2 },
  legendLine: { width: 16, height: 2, backgroundColor: "#888" },
  legendTxt: { color: "#bdbdbd" },
});
