import { useEffect, useState } from "react";
import { View, Text, StyleSheet, TextInput, Pressable, FlatList, ScrollView } from "react-native";
import { useStore } from "../../lib/store";
import type { DosingType, Intent } from "../../lib/types";

const PRESET_KEYS: Array<{ key: any; label: string }> = [
  { key: 'alcohol', label: 'Alcohol' },
  { key: 'cannabis', label: 'Cannabis' },
  { key: 'nicotine', label: 'Nicotine' },
  { key: 'caffeine', label: 'Caffeine' },
  { key: 'snacks', label: 'Snacks / treats' },
  { key: 'screen_time', label: 'Screen time' },
  { key: 'video_games', label: 'Video games' },
  { key: 'porn', label: 'Porn' },
];

export default function Habits() {
  const {
    bootstrap, habits, activeHabits, currentHabitId, setCurrentHabit,
    addPresetHabit, setHabitActive, deleteHabit,
    addCustomHabit, reasons, addReason, deleteReason,
    checkInHour, checkInMinute, setCheckInTime,
    setWeeklyGoal, weekdayRule, weekendRule, setRule
  } = useStore();

  const [customName, setCustomName] = useState("");
  const [customUnit, setCustomUnit] = useState("");
  const [customStep, setCustomStep] = useState("1");
  const [dosing, setDosing] = useState<DosingType>('count');
  const [draftReason, setDraftReason] = useState("");
  const [showManage, setShowManage] = useState(false);

  useEffect(() => { bootstrap(); }, [bootstrap]);

  const current = activeHabits.find(h => h.id === currentHabitId) || null;
  const unit = current?.unit || '';
  const step = current?.step || 1;

  const [goalDraft, setGoalDraft] = useState(current?.weekly_goal ? String(current.weekly_goal) : "");
  useEffect(() => setGoalDraft(current?.weekly_goal ? String(current.weekly_goal) : ""), [currentHabitId, current?.weekly_goal]);

  // Local UI state for default rules (mirrors store)
  const [wdIntent, setWdIntent] = useState<Intent>(weekdayRule?.intent || 'abstain');
  const [wdLimit, setWdLimit] = useState<number>(weekdayRule?.limit_number ?? (current?.dosing_type === 'duration' ? 30 : step));
  const [weIntent, setWeIntent] = useState<Intent>(weekendRule?.intent || 'limit');
  const [weLimit, setWeLimit] = useState<number>(weekendRule?.limit_number ?? (current?.dosing_type === 'duration' ? 60 : step * 2));
  useEffect(() => {
    setWdIntent(weekdayRule?.intent || 'abstain');
    setWdLimit(weekdayRule?.limit_number ?? (current?.dosing_type === 'duration' ? 30 : step));
    setWeIntent(weekendRule?.intent || 'limit');
    setWeLimit(weekendRule?.limit_number ?? (current?.dosing_type === 'duration' ? 60 : step * 2));
  }, [weekdayRule, weekendRule, currentHabitId]);

  const saveGoal = async () => {
    const val = goalDraft.trim() === "" ? null : Number(goalDraft);
    await setWeeklyGoal(val);
  };

  const saveRules = async () => {
    await setRule('weekday', wdIntent, wdIntent === 'limit' ? wdLimit : null);
    await setRule('weekend', weIntent, weIntent === 'limit' ? weLimit : null);
  };

  return (
    <ScrollView style={{ flex: 1, backgroundColor: "#0b0b0b" }} contentContainerStyle={{ padding: 20, gap: 12, paddingBottom: 40 }}>
      <Text style={s.h1}>Habits</Text>

      {/* GLOBAL check-in time at top */}
      <View style={s.card}>
        <Text style={s.cardTitle}>Daily Morning Check-In (applies to all habits)</Text>
        <Text style={s.body}>Current: {fmtTime(checkInHour, checkInMinute)}</Text>
        <View style={s.row}>
          {[7,8,9,10].map(h => (
            <Pressable key={h} style={s.choice} onPress={() => setCheckInTime(h, 0)}>
              <Text style={s.choiceTxt}>{fmtTime(h,0)}</Text>
            </Pressable>
          ))}
        </View>
      </View>

      <View style={s.card}>
        <Text style={s.cardTitle}>Active habits ({activeHabits.length})</Text>
        <View style={s.rowWrap}>
          {activeHabits.map(h => (
            <Pressable key={h.id} style={[s.chip, h.id === currentHabitId && s.chipActive]} onPress={() => setCurrentHabit(h.id)}>
              <Text style={[s.chipTxt, h.id === currentHabitId && s.chipTxtActive]}>{h.name}</Text>
            </Pressable>
          ))}
        </View>
        {activeHabits.length === 0 && <Text style={s.body}>No active habits yet. Add some below.</Text>}
      </View>

      {current && (
        <View style={s.card}>
          <Text style={s.cardTitle}>Weekly goal for {current.name}</Text>
          <Text style={s.body}>How many {unit} you’d like to stay under this week (Mon–Sun).</Text>
          <View style={s.row}>
            <TextInput
              style={s.input}
              keyboardType="numeric"
              value={goalDraft}
              onChangeText={setGoalDraft}
              placeholder={`e.g., ${current.dosing_type === 'duration' ? '180 (minutes)' : step * 7}`}
              placeholderTextColor="#777"
            />
            <Pressable style={s.primary} onPress={saveGoal}><Text style={s.primaryTxt}>Save</Text></Pressable>
          </View>

          <View style={[s.divider]} />

          <Text style={s.cardTitle}>Default plans</Text>
          <Text style={s.body}>We’ll pre-fill check-in based on the day. You can always change it.</Text>

          {/* Weekday */}
          <Text style={s.subhead}>Weekdays (Mon–Fri)</Text>
          <View style={s.row}>
            <Choice label="Abstain" active={wdIntent === 'abstain'} onPress={() => setWdIntent('abstain')} />
            <Choice label="Limit"   active={wdIntent === 'limit'}   onPress={() => setWdIntent('limit')} />
            <Choice label="Free"    active={wdIntent === 'free'}    onPress={() => setWdIntent('free')} />
          </View>
          {wdIntent === 'limit' && (
            <Stepper value={wdLimit} setValue={setWdLimit} step={step} unit={unit} />
          )}

          {/* Weekend */}
          <Text style={s.subhead}>Weekend (Sat–Sun)</Text>
          <View style={s.row}>
            <Choice label="Abstain" active={weIntent === 'abstain'} onPress={() => setWeIntent('abstain')} />
            <Choice label="Limit"   active={weIntent === 'limit'}   onPress={() => setWeIntent('limit')} />
            <Choice label="Free"    active={weIntent === 'free'}    onPress={() => setWeIntent('free')} />
          </View>
          {weIntent === 'limit' && (
            <Stepper value={weLimit} setValue={setWeLimit} step={step} unit={unit} />
          )}

          <Pressable style={[s.primary, { marginTop: 6 }]} onPress={saveRules}><Text style={s.primaryTxt}>Save defaults</Text></Pressable>
        </View>
      )}

      {/* Collapsible manage section */}
      <Pressable style={s.manageBtn} onPress={() => setShowManage(v => !v)}>
        <Text style={s.manageTxt}>{showManage ? "Hide Add/Remove Habits" : "Add/Remove Habits"}</Text>
      </Pressable>

      {showManage && (
        <>
          <View style={s.card}>
            <Text style={s.cardTitle}>Presets</Text>
            <View style={s.rowWrap}>
              {PRESET_KEYS.map(p => {
                const row = habits.find(h => h.type === p.key);
                const isActive = !!row && row.active === 1;
                return (
                  <Pressable
                    key={p.key}
                    style={[s.preset, isActive && s.presetActive]}
                    onPress={() => {
                      if (!row) addPresetHabit(p.key);
                      else setHabitActive(row.id, isActive ? false : true);
                    }}
                  >
                    <Text style={[s.presetTxt, isActive && s.presetTxtActive]}>{p.label}</Text>
                  </Pressable>
                );
              })}
            </View>
            <Text style={s.note}>Tap to toggle on/off. First tap creates it if not present.</Text>
          </View>

          <View style={s.card}>
            <Text style={s.cardTitle}>Add custom habit</Text>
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
              style={s.primary}
              onPress={() => {
                const stepN = Number(customStep) || 1;
                if (!customName.trim()) return;
                addCustomHabit(customName, dosing, customUnit || suggestUnit(dosing), stepN);
                setCustomName(""); setCustomUnit(""); setCustomStep("1");
              }}
            >
              <Text style={s.primaryTxt}>Add custom</Text>
            </Pressable>
          </View>
        </>
      )}

      <View style={s.card}>
        <Text style={s.cardTitle}>Reasons for {current ? current.name : '—'}</Text>
        {!current ? (
          <Text style={s.body}>Select an active habit above to manage its reasons.</Text>
        ) : (
          <>
            <TextInput
              style={s.input}
              value={draftReason}
              onChangeText={setDraftReason}
              placeholder="Why does this matter to you?"
              placeholderTextColor="#777"
            />
            <Pressable style={s.primary} onPress={() => { if (draftReason.trim()) { addReason(draftReason); setDraftReason(""); } }}>
              <Text style={s.primaryTxt}>Save reason</Text>
            </Pressable>
            <FlatList
              data={useStore.getState().reasons}
              keyExtractor={(r) => String(r.id)}
              renderItem={({ item }) => (
                <View style={s.reasonRow}>
                  <Text style={s.reasonTxt}>• {item.text}</Text>
                  <Pressable style={s.deleteBtn} onPress={() => deleteReason(item.id)}>
                    <Text style={s.deleteTxt}>Delete</Text>
                  </Pressable>
                </View>
              )}
            />
          </>
        )}
      </View>

      {current && (
        <View style={s.card}>
          <Text style={s.cardTitle}>Danger zone</Text>
          <Pressable style={s.danger} onPress={() => deleteHabit(current.id)}>
            <Text style={s.dangerTxt}>Hide this habit (keep history)</Text>
          </Pressable>
        </View>
      )}
    </ScrollView>
  );
}

function Stepper({ value, setValue, step, unit }: { value: number; setValue: (n: number)=>void; step: number; unit: string }) {
  const dec = () => setValue(Math.max(step, Math.round((value - step) / step) * step));
  const inc = () => setValue(Math.round((value + step) / step) * step);
  return (
    <View style={[s.row, { justifyContent: 'flex-start', gap: 12 }]}>
      <Pressable style={s.stepBtn} onPress={dec}><Text style={s.stepTxt}>−</Text></Pressable>
      <Text style={s.limitNum}>{value}</Text>
      <Text style={s.unitTxt}>{unit}</Text>
      <Pressable style={s.stepBtn} onPress={inc}><Text style={s.stepTxt}>+</Text></Pressable>
    </View>
  );
}

function suggestUnit(d: DosingType) {
  if (d === 'duration') return 'minutes';
  if (d === 'quantity') return 'mg';
  if (d === 'boolean') return 'times';
  return 'count';
}
function fmtTime(h: number, m: number) {
  const hh = ((h + 11) % 12) + 1;
  const ampm = h < 12 ? 'AM' : 'PM';
  return `${hh}:${m.toString().padStart(2,'0')} ${ampm}`;
}
function Choice({ label, active, onPress }: { label: string; active: boolean; onPress: () => void }) {
  return <Pressable onPress={onPress} style={[s.choice, active && s.choiceActive]}><Text style={[s.choiceTxt, active && s.choiceTxtActive]}>{label}</Text></Pressable>;
}

const s = StyleSheet.create({
  h1: { color: "#fff", fontSize: 22, fontWeight: "700", marginBottom: 6 },
  body: { color: "#bdbdbd" },
  note: { color: "#888" },

  card: { backgroundColor: "#151515", padding: 16, borderRadius: 16, gap: 10, borderColor: "#202020", borderWidth: 1, marginBottom: 8 },
  cardTitle: { color: "#eaeaea", fontSize: 16, fontWeight: "600" },
  subhead: { color: "#eaeaea", fontWeight: "700", marginTop: 6 },

  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  rowWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },

  chip: { backgroundColor: "#1f1f1f", borderColor: "#2a2a2a", borderWidth: 1, borderRadius: 999, paddingVertical: 6, paddingHorizontal: 10 },
  chipActive: { backgroundColor: "#2f6df6", borderColor: "#2f6df6" },
  chipTxt: { color: "#bdbdbd", fontWeight: "600" },
  chipTxtActive: { color: "#fff" },

  choice: { backgroundColor: "#1f1f1f", borderColor: "#2a2a2a", borderWidth: 1, borderRadius: 12, paddingVertical: 8, paddingHorizontal: 12 },
  choiceActive: { backgroundColor: "#2f6df6", borderColor: "#2f6df6" },
  choiceTxt: { color: "#fff", fontWeight: "600" },
  choiceTxtActive: { color: "#fff" },

  input: { backgroundColor: "#1a1a1a", color: "#fff", borderRadius: 10, borderWidth: 1, borderColor: "#2a2a2a", paddingHorizontal: 12, paddingVertical: 10 },

  // stepper
  stepBtn: { width: 40, height: 40, borderRadius: 12, backgroundColor: "#1f1f1f", alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: "#2a2a2a" },
  stepTxt: { color: "#fff", fontSize: 22, fontWeight: '700' },
  limitNum: { color: "#fff", fontSize: 18, fontWeight: '700', minWidth: 28, textAlign: 'center' },
  unitTxt: { color: "#bdbdbd", fontSize: 16, fontWeight: "600" },

  primary: { backgroundColor: "#2f6df6", paddingVertical: 12, borderRadius: 12, alignItems: "center" },
  primaryTxt: { color: "#fff", fontWeight: "700" },

  manageBtn: { backgroundColor: "#1f1f1f", borderColor: "#2a2a2a", borderWidth: 1, borderRadius: 12, paddingVertical: 10, alignItems: "center" },
  manageTxt: { color: "#fff", fontWeight: "700" },

  preset: { backgroundColor: "#1f1f1f", borderColor: "#2a2a2a", borderWidth: 1, borderRadius: 12, paddingVertical: 8, paddingHorizontal: 12 },
  presetActive: { backgroundColor: "#2f6df6", borderColor: "#2f6df6" },
  presetTxt: { color: "#bdbdbd", fontWeight: "600" },
  presetTxtActive: { color: "#fff" },

  reasonRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, backgroundColor: '#111', padding: 10, borderRadius: 10, borderWidth: 1, borderColor: '#222', marginTop: 6 },
  reasonTxt: { color: "#eaeaea", flex: 1, marginRight: 8 },
  deleteBtn: { backgroundColor: "#333", paddingVertical: 6, paddingHorizontal: 10, borderRadius: 8 },
  deleteTxt: { color: "#fff", fontWeight: "600" },

  danger: { backgroundColor: "#5b2b2b", paddingVertical: 10, borderRadius: 12, alignItems: "center", borderWidth: 1, borderColor: "#7a3a3a" },
  dangerTxt: { color: "#fff", fontWeight: "700" },
});
