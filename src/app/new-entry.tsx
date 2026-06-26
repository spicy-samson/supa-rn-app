import { supabase } from "@/lib/supabase";
import { MOODS, formatDate } from "@/lib/journal";
import { useRouter } from "expo-router";
import { useState } from "react";
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import tw from "twrnc";

export default function NewEntryModal() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const todayStr = formatDate(new Date());

  const [date] = useState(todayStr);
  const [mood, setMood] = useState<number | null>(null);
  const [content, setContent] = useState("");
  const [taskLabel, setTaskLabel] = useState("");
  const [saving, setSaving] = useState(false);

  const displayDate = (() => {
    const [y, m, d] = date.split("-").map(Number);
    const dt = new Date(y, m - 1, d);
    const days = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
    const months = [
      "Jan", "Feb", "Mar", "Apr", "May", "Jun",
      "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
    ];
    return `${days[dt.getDay()]}, ${months[dt.getMonth()]} ${d}`;
  })();

  async function save() {
    if (!content.trim()) {
      Alert.alert("Empty", "Write something first.");
      return;
    }
    setSaving(true);

    const { error } = await supabase
      .from("journal_entries")
      .upsert(
        { entry_date: date, content: content.trim() },
        { onConflict: "entry_date" }
      );

    if (error) {
      Alert.alert("Error", error.message);
      setSaving(false);
      return;
    }

    if (taskLabel.trim()) {
      await supabase.from("checklist_items").insert({
        entry_date: date,
        label: taskLabel.trim(),
        sort_order: 0,
      });
    }

    setSaving(false);
    router.back();
  }

  return (
    <KeyboardAvoidingView
      style={[tw`flex-1 bg-gray-50`, { paddingTop: insets.top }]}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      {/* Header: Cancel / Title / Save */}
      <View
        style={tw`flex-row items-center justify-between px-5 py-3 border-b border-gray-200 bg-white`}
      >
        <Pressable onPress={() => router.back()}>
          <Text style={tw`text-base text-gray-500`}>Cancel</Text>
        </Pressable>
        <Text style={tw`text-base font-bold text-gray-900`}>New Entry</Text>
        <Pressable onPress={save} disabled={saving}>
          <Text
            style={tw`text-base font-bold ${saving ? "text-gray-400" : "text-indigo-600"}`}
          >
            Save
          </Text>
        </Pressable>
      </View>

      <ScrollView
        contentContainerStyle={tw`px-5 pb-20`}
        keyboardShouldPersistTaps="handled"
      >
        {/* Date */}
        <Text style={tw`text-xs font-bold text-gray-900 mt-5 mb-2`}>Date</Text>
        <View
          style={tw`bg-white border border-gray-200 rounded-xl px-4 py-3 flex-row justify-between`}
        >
          <Text style={tw`text-sm text-gray-600`}>When</Text>
          <Text style={tw`text-sm text-indigo-600 font-semibold`}>
            {displayDate} ›
          </Text>
        </View>

        {/* Mood */}
        <Text style={tw`text-xs font-bold text-gray-900 mt-5 mb-2`}>
          How was today?
        </Text>
        <View style={tw`flex-row gap-2`}>
          {MOODS.map((emoji, i) => (
            <Pressable
              key={i}
              onPress={() => setMood(i)}
              style={[
                tw`flex-1 h-11 items-center justify-center rounded-xl border`,
                mood === i
                  ? tw`bg-indigo-100 border-indigo-500`
                  : tw`bg-white border-gray-200`,
              ]}
            >
              <Text style={tw`text-lg`}>{emoji}</Text>
            </Pressable>
          ))}
        </View>

        {/* Journal content */}
        <Text style={tw`text-xs font-bold text-gray-900 mt-5 mb-2`}>
          Journal
        </Text>
        <TextInput
          style={tw`bg-white border border-gray-200 rounded-xl px-4 py-3 text-base text-gray-800 min-h-[140px]`}
          placeholder="What's on your mind?"
          placeholderTextColor="#9ca3af"
          value={content}
          onChangeText={setContent}
          multiline
          textAlignVertical="top"
        />

        {/* Optional task */}
        <Text style={tw`text-xs font-bold text-gray-900 mt-5 mb-2`}>
          Link a task{" "}
          <Text style={tw`font-normal text-gray-400`}>(optional)</Text>
        </Text>
        <TextInput
          style={tw`bg-white border border-dashed border-gray-300 rounded-xl px-4 py-3 text-sm`}
          placeholder="Add a task for this day…"
          placeholderTextColor="#9ca3af"
          value={taskLabel}
          onChangeText={setTaskLabel}
          returnKeyType="done"
        />

        {/* Save button */}
        <Pressable
          onPress={save}
          disabled={saving}
          style={({ pressed }) => [
            tw`bg-indigo-600 rounded-xl py-4 mt-6 items-center`,
            (pressed || saving) && tw`opacity-70`,
          ]}
        >
          <Text style={tw`text-white font-bold text-base`}>
            {saving ? "Saving…" : "Save entry"}
          </Text>
        </Pressable>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
