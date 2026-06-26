import { supabase } from "@/lib/supabase";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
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

type JournalEntry = {
  id: number;
  entry_date: string;
  content: string;
};

type ChecklistItem = {
  id: number;
  entry_date: string;
  label: string;
  is_done: boolean;
  sort_order: number;
};

const DAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTH_NAMES = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

function formatDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function getCalendarDays(year: number, month: number): (number | null)[] {
  const firstDay = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const cells: (number | null)[] = [];
  for (let i = 0; i < firstDay; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) cells.push(d);
  while (cells.length < 42) cells.push(null);
  return cells;
}

export default function JournalScreen() {
  const insets = useSafeAreaInsets();
  const today = formatDate(new Date());

  const [selectedDate, setSelectedDate] = useState(today);
  const [currentMonth, setCurrentMonth] = useState(new Date());
  const [journalContent, setJournalContent] = useState("");
  const [journalEntryId, setJournalEntryId] = useState<number | null>(null);
  const [checklistItems, setChecklistItems] = useState<ChecklistItem[]>([]);
  const [newTaskLabel, setNewTaskLabel] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [datesWithEntries, setDatesWithEntries] = useState<Set<string>>(new Set());

  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const contentRef = useRef(journalContent);
  contentRef.current = journalContent;

  const currentYear = currentMonth.getFullYear();
  const currentMonthIdx = currentMonth.getMonth();
  const calendarDays = getCalendarDays(currentYear, currentMonthIdx);

  // Fetch day data when selected date changes
  useEffect(() => {
    fetchDayData(selectedDate);
  }, [selectedDate]);

  // Fetch dot indicators when month changes
  useEffect(() => {
    fetchMonthDots();
  }, [currentYear, currentMonthIdx]);

  async function fetchDayData(dateStr: string) {
    setLoading(true);

    const [entryRes, checkRes] = await Promise.all([
      supabase
        .from("journal_entries")
        .select("*")
        .eq("entry_date", dateStr)
        .maybeSingle(),
      supabase
        .from("checklist_items")
        .select("*")
        .eq("entry_date", dateStr)
        .order("sort_order", { ascending: true }),
    ]);

    if (entryRes.error) console.error("Journal fetch:", entryRes.error.message);
    if (checkRes.error) console.error("Checklist fetch:", checkRes.error.message);

    setJournalContent(entryRes.data?.content ?? "");
    setJournalEntryId(entryRes.data?.id ?? null);
    setChecklistItems(checkRes.data ?? []);
    setLoading(false);
  }

  async function fetchMonthDots() {
    const monthStart = `${currentYear}-${String(currentMonthIdx + 1).padStart(2, "0")}-01`;
    const lastDay = new Date(currentYear, currentMonthIdx + 1, 0).getDate();
    const monthEnd = `${currentYear}-${String(currentMonthIdx + 1).padStart(2, "0")}-${lastDay}`;

    const [journalRes, checkRes] = await Promise.all([
      supabase
        .from("journal_entries")
        .select("entry_date")
        .gte("entry_date", monthStart)
        .lte("entry_date", monthEnd),
      supabase
        .from("checklist_items")
        .select("entry_date")
        .gte("entry_date", monthStart)
        .lte("entry_date", monthEnd),
    ]);

    const dates = new Set<string>();
    journalRes.data?.forEach((r) => dates.add(r.entry_date));
    checkRes.data?.forEach((r) => dates.add(r.entry_date));
    setDatesWithEntries(dates);
  }

  const saveJournal = useCallback(async (content: string) => {
    if (!content.trim() && !journalEntryId) return;
    setSaving(true);
    const { error } = await supabase
      .from("journal_entries")
      .upsert(
        { entry_date: selectedDate, content },
        { onConflict: "entry_date" }
      );
    if (error) Alert.alert("Error", error.message);
    setSaving(false);
    setDatesWithEntries((prev) => new Set(prev).add(selectedDate));
  }, [selectedDate, journalEntryId]);

  function onJournalChange(text: string) {
    setJournalContent(text);
    if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    saveTimerRef.current = setTimeout(() => saveJournal(text), 800);
  }

  function changeMonth(delta: number) {
    setCurrentMonth(new Date(currentYear, currentMonthIdx + delta, 1));
  }

  function selectDay(day: number) {
    // Save current journal before switching
    if (saveTimerRef.current) {
      clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }
    if (contentRef.current.trim()) {
      saveJournal(contentRef.current);
    }

    const dateStr = formatDate(new Date(currentYear, currentMonthIdx, day));
    setSelectedDate(dateStr);
  }

  async function addChecklistItem() {
    const trimmed = newTaskLabel.trim();
    if (!trimmed) return;
    const { data, error } = await supabase
      .from("checklist_items")
      .insert({
        entry_date: selectedDate,
        label: trimmed,
        sort_order: checklistItems.length,
      })
      .select()
      .single();
    if (error) {
      Alert.alert("Error", error.message);
      return;
    }
    setChecklistItems((prev) => [...prev, data]);
    setNewTaskLabel("");
    setDatesWithEntries((prev) => new Set(prev).add(selectedDate));
  }

  async function toggleItem(item: ChecklistItem) {
    const { error } = await supabase
      .from("checklist_items")
      .update({ is_done: !item.is_done })
      .eq("id", item.id);
    if (error) {
      Alert.alert("Error", error.message);
      return;
    }
    setChecklistItems((prev) =>
      prev.map((i) => (i.id === item.id ? { ...i, is_done: !i.is_done } : i))
    );
  }

  async function deleteItem(id: number) {
    const { error } = await supabase
      .from("checklist_items")
      .delete()
      .eq("id", id);
    if (error) {
      Alert.alert("Error", error.message);
      return;
    }
    setChecklistItems((prev) => prev.filter((i) => i.id !== id));
  }

  function confirmDelete(item: ChecklistItem) {
    Alert.alert("Delete Task", `Remove "${item.label}"?`, [
      { text: "Cancel", style: "cancel" },
      { text: "Delete", style: "destructive", onPress: () => deleteItem(item.id) },
    ]);
  }

  const selectedParts = selectedDate.split("-");
  const selectedFormatted = `${MONTH_NAMES[Number(selectedParts[1]) - 1]} ${Number(selectedParts[2])}, ${selectedParts[0]}`;

  return (
    <KeyboardAvoidingView
      style={[tw`flex-1 bg-gray-50`, { paddingTop: insets.top }]}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <ScrollView
        contentContainerStyle={tw`pb-32`}
        keyboardShouldPersistTaps="handled"
      >
        {/* Header */}
        <View style={tw`px-5 pt-4 pb-2`}>
          <Text style={tw`text-3xl font-bold text-gray-900`}>Journal</Text>
          <Text style={tw`text-sm text-gray-500 mt-1`}>{selectedFormatted}</Text>
        </View>

        {/* Calendar */}
        <View style={tw`mx-5 bg-white rounded-2xl p-4 shadow-sm`}>
          {/* Month nav */}
          <View style={tw`flex-row items-center justify-between mb-3`}>
            <Pressable onPress={() => changeMonth(-1)} style={tw`p-2`}>
              <Text style={tw`text-lg text-indigo-600 font-bold`}>‹</Text>
            </Pressable>
            <Text style={tw`text-base font-semibold text-gray-800`}>
              {MONTH_NAMES[currentMonthIdx]} {currentYear}
            </Text>
            <Pressable onPress={() => changeMonth(1)} style={tw`p-2`}>
              <Text style={tw`text-lg text-indigo-600 font-bold`}>›</Text>
            </Pressable>
          </View>

          {/* Day name headers */}
          <View style={tw`flex-row`}>
            {DAY_NAMES.map((d) => (
              <View key={d} style={tw`w-[14.28%] items-center py-1`}>
                <Text style={tw`text-xs font-medium text-gray-400`}>{d}</Text>
              </View>
            ))}
          </View>

          {/* Day grid */}
          <View style={tw`flex-row flex-wrap`}>
            {calendarDays.map((day, i) => {
              if (day === null) {
                return <View key={`empty-${i}`} style={tw`w-[14.28%] h-10`} />;
              }

              const dateStr = formatDate(
                new Date(currentYear, currentMonthIdx, day)
              );
              const isSelected = dateStr === selectedDate;
              const isToday = dateStr === today;
              const hasEntry = datesWithEntries.has(dateStr);

              return (
                <Pressable
                  key={dateStr}
                  onPress={() => selectDay(day)}
                  style={tw`w-[14.28%] items-center py-1`}
                >
                  <View
                    style={[
                      tw`w-9 h-9 items-center justify-center rounded-full`,
                      isSelected && tw`bg-indigo-600`,
                      !isSelected && isToday && tw`border border-indigo-400`,
                    ]}
                  >
                    <Text
                      style={[
                        tw`text-sm`,
                        isSelected
                          ? tw`text-white font-bold`
                          : isToday
                            ? tw`text-indigo-600 font-semibold`
                            : tw`text-gray-700`,
                      ]}
                    >
                      {day}
                    </Text>
                  </View>
                  {hasEntry && (
                    <View
                      style={tw`w-1.5 h-1.5 rounded-full mt-0.5 ${
                        isSelected ? "bg-white" : "bg-indigo-400"
                      }`}
                    />
                  )}
                </Pressable>
              );
            })}
          </View>
        </View>

        {loading ? (
          <ActivityIndicator style={tw`mt-10`} size="large" color="#6366f1" />
        ) : (
          <>
            {/* Journal Entry */}
            <View style={tw`mx-5 mt-4`}>
              <View style={tw`flex-row items-center justify-between mb-2`}>
                <Text style={tw`text-lg font-semibold text-gray-800`}>
                  Journal
                </Text>
                {saving && (
                  <Text style={tw`text-xs text-gray-400`}>Saving...</Text>
                )}
              </View>
              <TextInput
                style={tw`bg-white border border-gray-200 rounded-xl px-4 py-3 text-base text-gray-800 min-h-[120px]`}
                placeholder="How was your day?"
                placeholderTextColor="#9ca3af"
                value={journalContent}
                onChangeText={onJournalChange}
                onBlur={() => saveJournal(journalContent)}
                multiline
                textAlignVertical="top"
              />
            </View>

            {/* Checklist */}
            <View style={tw`mx-5 mt-5`}>
              <Text style={tw`text-lg font-semibold text-gray-800 mb-2`}>
                Tasks
              </Text>

              {checklistItems.map((item) => (
                <Pressable
                  key={item.id}
                  onPress={() => toggleItem(item)}
                  onLongPress={() => confirmDelete(item)}
                  style={({ pressed }) => [
                    tw`flex-row items-center bg-white rounded-xl px-4 py-3.5 mb-2 shadow-sm`,
                    pressed && tw`bg-gray-100`,
                  ]}
                >
                  {/* Checkbox */}
                  <View
                    style={[
                      tw`w-6 h-6 rounded-lg border-2 items-center justify-center mr-3`,
                      item.is_done
                        ? tw`bg-indigo-600 border-indigo-600`
                        : tw`border-gray-300`,
                    ]}
                  >
                    {item.is_done && (
                      <Text style={tw`text-white text-xs font-bold`}>✓</Text>
                    )}
                  </View>
                  <Text
                    style={[
                      tw`flex-1 text-base`,
                      item.is_done
                        ? tw`text-gray-400 line-through`
                        : tw`text-gray-800`,
                    ]}
                  >
                    {item.label}
                  </Text>
                </Pressable>
              ))}

              {checklistItems.length === 0 && (
                <Text style={tw`text-gray-400 text-sm mb-3`}>
                  No tasks yet. Add one below!
                </Text>
              )}

              {/* Add task input */}
              <View style={tw`flex-row items-center gap-2 mt-1`}>
                <TextInput
                  style={tw`flex-1 bg-white border border-gray-300 rounded-xl px-4 py-3 text-base`}
                  placeholder="Add a task..."
                  placeholderTextColor="#9ca3af"
                  value={newTaskLabel}
                  onChangeText={setNewTaskLabel}
                  onSubmitEditing={addChecklistItem}
                  returnKeyType="done"
                />
                <Pressable
                  onPress={addChecklistItem}
                  style={({ pressed }) => [
                    tw`bg-indigo-600 rounded-xl px-5 py-3`,
                    pressed && tw`opacity-70`,
                  ]}
                >
                  <Text style={tw`text-white font-semibold text-base`}>Add</Text>
                </Pressable>
              </View>
            </View>
          </>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
