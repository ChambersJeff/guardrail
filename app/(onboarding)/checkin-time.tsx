import { useState } from "react";
import { View, Text, StyleSheet, Pressable, Platform } from "react-native";
import DateTimePicker, { AndroidEvent } from "@react-native-community/datetimepicker";
import { useRouter } from "expo-router";
import { useStore } from "../../lib/store";

export default function OnbTime() {
  const router = useRouter();
  const { checkInHour, checkInMinute, setCheckInTime } = useStore();

  // Selected time (previewed on screen)
  const [date, setDate] = useState(() => {
    const d = new Date();
    d.setHours(checkInHour, checkInMinute, 0, 0);
    return d;
  });

  // Show the native picker only when requested
  const [showPicker, setShowPicker] = useState(false);

  const openPicker = () => setShowPicker(true);
  const closePicker = () => setShowPicker(false);

  const onAndroidChange = async (event: AndroidEvent, picked?: Date) => {
    // Android picker is a dialog; hide it either way
    setShowPicker(false);
    if (event.type === "set" && picked) {
      setDate(picked);
    }
  };

  const onIOSChange = (_: any, picked?: Date) => {
    if (picked) setDate(picked);
  };

  const handleContinue = async () => {
    await setCheckInTime(date.getHours(), date.getMinutes()); // single global check-in time
    router.push("/(onboarding)/reasons");
  };

  return (
    <View style={s.wrap}>
      <Text style={s.h1}>Morning Check-in time</Text>
      <Text style={s.body}>We’ll ping you at this time every day to set today’s plan.</Text>

      <View style={s.card}>
        <Text style={s.preview}>Selected: <Text style={s.previewTime}>{fmtTime(date.getHours(), date.getMinutes())}</Text></Text>

        <Pressable style={s.primary} onPress={openPicker}>
          <Text style={s.primaryTxt}>Pick a time</Text>
        </Pressable>

        {/* Quick picks */}
        <View style={[s.row, { marginTop: 8 }]}>
          {[7, 8, 9, 10].map((h) => (
            <Pressable
              key={h}
              style={s.choice}
              onPress={() => {
                const d = new Date();
                d.setHours(h, 0, 0, 0);
                setDate(d);
              }}
            >
              <Text style={s.choiceTxt}>{fmtTime(h, 0)}</Text>
            </Pressable>
          ))}
        </View>
      </View>

      <Pressable style={s.primary} onPress={handleContinue}>
        <Text style={s.primaryTxt}>Continue</Text>
      </Pressable>

      {/* Native time picker — rendered ONLY when requested */}
      {showPicker &&
        (Platform.OS === "android" ? (
          <DateTimePicker
            mode="time"
            value={date}
            is24Hour={false}
            onChange={onAndroidChange}
          />
        ) : (
          <View style={s.overlay}>
            <View style={s.sheet}>
              <Text style={s.sheetTitle}>Pick a time</Text>
              <DateTimePicker
                mode="time"
                value={date}
                onChange={onIOSChange}
                minuteInterval={5}
              />
              <View style={[s.row, { justifyContent: "flex-end" }]}>
                <Pressable style={[s.secondary, { marginRight: 8 }]} onPress={closePicker}>
                  <Text style={s.secondaryTxt}>Cancel</Text>
                </Pressable>
                <Pressable style={s.primary} onPress={closePicker}>
                  <Text style={s.primaryTxt}>Use {fmtTime(date.getHours(), date.getMinutes())}</Text>
                </Pressable>
              </View>
            </View>
          </View>
        ))}
    </View>
  );
}

function fmtTime(h: number, m: number) {
  const hh = ((h + 11) % 12) + 1;
  const ampm = h < 12 ? "AM" : "PM";
  return `${hh}:${m.toString().padStart(2, "0")} ${ampm}`;
}

const s = StyleSheet.create({
  wrap: { flex: 1, backgroundColor: "#0b0b0b", padding: 24, gap: 14 },
  h1: { color: "#fff", fontSize: 22, fontWeight: "800" },
  body: { color: "#bdbdbd" },

  card: { backgroundColor: "#151515", padding: 16, borderRadius: 16, gap: 12, borderColor: "#202020", borderWidth: 1 },
  preview: { color: "#bdbdbd" },
  previewTime: { color: "#fff", fontWeight: "800" },

  row: { flexDirection: "row", flexWrap: "wrap", gap: 8 },

  choice: { backgroundColor: "#1f1f1f", borderColor: "#2a2a2a", borderWidth: 1, borderRadius: 12, paddingVertical: 8, paddingHorizontal: 12 },
  choiceTxt: { color: "#fff", fontWeight: "600" },

  primary: { backgroundColor: "#2f6df6", paddingVertical: 14, borderRadius: 14, alignItems: "center", marginTop: 4 },
  primaryTxt: { color: "#fff", fontWeight: "800" },

  secondary: { backgroundColor: "#333", paddingVertical: 10, paddingHorizontal: 14, borderRadius: 12, alignItems: "center" },
  secondaryTxt: { color: "#fff", fontWeight: "700" },

  overlay: { position: "absolute", left: 0, right: 0, top: 0, bottom: 0, backgroundColor: "rgba(0,0,0,0.5)", alignItems: "center", justifyContent: "center" },
  sheet: { width: "90%", backgroundColor: "#151515", borderRadius: 16, padding: 16, gap: 12, borderWidth: 1, borderColor: "#202020" },
  sheetTitle: { color: "#fff", fontSize: 16, fontWeight: "700" },
});
