import { supabase } from "@/lib/supabase";
import {
  ChecklistItem,
  DAY_NAMES,
  MONTH_NAMES,
  formatDate,
  getCalendarDays,
  fetchMonthDots,
} from "@/lib/journal";
import { useRouter } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import tw from "twrnc";

export default function HomeScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const today = formatDate(new Date());

  const [selectedDate, setSelectedDate] = useState(today);
  const [currentMonth, setCurrentMonth] = useState(new Date());
  const [journalContent, setJournalContent] = useState("");
  const [journalEntryId, setJournalEntryId] = useState<number | null>(null);
  const [checklistItems, setChecklistItems] = useState<ChecklistItem[]>([]);
  const [newTaskLabel, setNewTaskLabel] = useState("");
  const [loading, setLoading] = useState(true);
  const [datesWithEntries, setDatesWithEntries] = useState<Set<string>>(
    new Set()
  );

  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const contentRef = useRef(journalContent);
  contentRef.current = journalContent;

  const currentYear = currentMonth.getFullYear();
  const currentMonthIdx = currentMonth.getMonth();
  const calendarDays = getCalendarDays(currentYear, currentMonthIdx);

  useEffect(() => {
    fetchDayData(selectedDate);
  }, [selectedDate]);

  useEffect(() => {
    fetchMonthDots(currentYear, currentMonthIdx).then(setDatesWithEntries);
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
    setJournalContent(entryRes.data?.content ?? "");
    setJournalEntryId(entryRes.data?.id ?? null);
    setChecklistItems(checkRes.data ?? []);
    setLoading(false);
  }

  const saveJournal = useCallback(
    async (content: string) => {
      if (!content.trim() && !journalEntryId) return;
      await supabase
        .from("journal_entries")
        .upsert(
          { entry_date: selectedDate, content },
          { onConflict: "entry_date" }
        );
      setDatesWithEntries((prev) => new Set(prev).add(selectedDate));
    },
    [selectedDate, journalEntryId]
  );

  function changeMonth(delta: number) {
    setCurrentMonth(new Date(currentYear, currentMonthIdx + delta, 1));
  }

  function selectDay(day: number) {
    if (saveTimerRef.current) {
      clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }
    if (contentRef.current.trim()) saveJournal(contentRef.current);
    setSelectedDate(
      formatDate(new Date(currentYear, currentMonthIdx, day))
    );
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
    if (error) return Alert.alert("Error", error.message);
    setChecklistItems((prev) => [...prev, data]);
    setNewTaskLabel("");
    setDatesWithEntries((prev) => new Set(prev).add(selectedDate));
  }

  async function toggleItem(item: ChecklistItem) {
    const { error } = await supabase
      .from("checklist_items")
      .update({ is_done: !item.is_done })
      .eq("id", item.id);
    if (error) return Alert.alert("Error", error.message);
    setChecklistItems((prev) =>
      prev.map((i) => (i.id === item.id ? { ...i, is_done: !i.is_done } : i))
    );
  }

  async function deleteItem(id: number) {
    await supabase.from("checklist_items").delete().eq("id", id);
    setChecklistItems((prev) => prev.filter((i) => i.id !== id));
  }

  return (
    <View style={[tw`flex-1 bg-gray-50`, { paddingTop: insets.top }]}>
      <ScrollView
        contentContainerStyle={tw`pb-32`}
        keyboardShouldPersistTaps="handled"
      >
        {/* Header */}
        <View style={tw`px-5 pt-4 pb-2`}>
          <Text style={tw`text-3xl font-extrabold text-gray-900`}>Today</Text>
        </View>

        {/* Calendar */}
        <View style={tw`mx-5 bg-white rounded-2xl p-4 shadow-sm`}>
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

          <View style={tw`flex-row`}>
            {DAY_NAMES.map((d) => (
              <View key={d} style={tw`w-[14.28%] items-center py-1`}>
                <Text style={tw`text-xs font-medium text-gray-400`}>{d}</Text>
              </View>
            ))}
          </View>

          <View style={tw`flex-row flex-wrap`}>
            {calendarDays.map((day, i) => {
              if (day === null)
                return <View key={`e-${i}`} style={tw`w-[14.28%] h-10`} />;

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
                      style={tw`w-1.5 h-1.5 rounded-full mt-0.5 ${isSelected ? "bg-white" : "bg-indigo-400"}`}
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
            {/* Journal Card */}
            <View style={tw`mx-5 mt-4`}>
              <Text style={tw`text-base font-bold text-gray-800 mb-2`}>
                Journal
              </Text>
              <Pressable
                onPress={() => router.push("/new-entry" as any)}
                style={tw`bg-white border border-gray-200 rounded-xl p-4 shadow-sm`}
              >
                <Text style={tw`text-xs text-gray-400 mb-2 uppercase tracking-wide`}>
                  {selectedDate === today ? "TODAY" : selectedDate} ·{" "}
                  {journalContent.trim() ? "1 ENTRY" : "NO ENTRIES"}
                </Text>
                {journalContent.trim() ? (
                  <Text style={tw`text-sm text-gray-600`} numberOfLines={3}>
                    {journalContent}
                  </Text>
                ) : (
                  <Text style={tw`text-sm text-gray-400 italic`}>
                    Tap to write something…
                  </Text>
                )}
              </Pressable>
            </View>

            {/* Tasks */}
            <View style={tw`mx-5 mt-5`}>
              <Text style={tw`text-base font-bold text-gray-800 mb-2`}>
                Tasks
              </Text>
              {checklistItems.map((item) => (
                <Pressable
                  key={item.id}
                  onPress={() => toggleItem(item)}
                  onLongPress={() =>
                    Alert.alert("Delete Task", `Remove "${item.label}"?`, [
                      { text: "Cancel", style: "cancel" },
                      {
                        text: "Delete",
                        style: "destructive",
                        onPress: () => deleteItem(item.id),
                      },
                    ])
                  }
                  style={tw`flex-row items-center bg-white border border-gray-200 rounded-xl px-4 py-3 mb-2`}
                >
                  <View
                    style={[
                      tw`w-5 h-5 rounded-md border-2 items-center justify-center mr-3`,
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
                      tw`flex-1 text-sm`,
                      item.is_done
                        ? tw`text-gray-400 line-through`
                        : tw`text-gray-800`,
                    ]}
                  >
                    {item.label}
                  </Text>
                </Pressable>
              ))}

              {/* Add task */}
              <View style={tw`flex-row items-center gap-2 mt-1`}>
                <TextInput
                  style={tw`flex-1 bg-white border border-dashed border-gray-300 rounded-xl px-4 py-3 text-sm`}
                  placeholder="Add a task…"
                  placeholderTextColor="#9ca3af"
                  value={newTaskLabel}
                  onChangeText={setNewTaskLabel}
                  onSubmitEditing={addChecklistItem}
                  returnKeyType="done"
                />
                {newTaskLabel.trim() ? (
                  <Pressable
                    onPress={addChecklistItem}
                    style={tw`bg-indigo-600 rounded-xl px-4 py-3`}
                  >
                    <Text style={tw`text-white font-semibold text-sm`}>Add</Text>
                  </Pressable>
                ) : null}
              </View>
            </View>
          </>
        )}
      </ScrollView>

      {/* FAB */}
      <Pressable
        onPress={() => router.push("/new-entry" as any)}
        style={tw`absolute bottom-24 right-5 w-14 h-14 bg-indigo-600 rounded-full items-center justify-center shadow-lg`}
      >
        <Text style={tw`text-white text-3xl font-light`}>+</Text>
      </Pressable>
    </View>
  );
}
