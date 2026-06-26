import { supabase } from "@/lib/supabase";
import { JournalEntry, MONTH_NAMES, DAY_NAMES } from "@/lib/journal";
import { useRouter } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import tw from "twrnc";

export default function JournalHistoryScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const [entries, setEntries] = useState<JournalEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");

  const fetchEntries = useCallback(async () => {
    setLoading(true);
    let query = supabase
      .from("journal_entries")
      .select("*")
      .order("entry_date", { ascending: false });
    if (search.trim()) {
      query = query.ilike("content", `%${search.trim()}%`);
    }
    const { data } = await query;
    setEntries(data ?? []);
    setLoading(false);
  }, [search]);

  useEffect(() => {
    fetchEntries();
  }, [fetchEntries]);

  function parseDate(dateStr: string) {
    const [y, m, d] = dateStr.split("-").map(Number);
    const date = new Date(y, m - 1, d);
    return {
      day: d,
      month: MONTH_NAMES[m - 1]?.substring(0, 3).toUpperCase() ?? "",
      dayName: DAY_NAMES[date.getDay()]?.toUpperCase() ?? "",
    };
  }

  return (
    <View style={[tw`flex-1 bg-gray-50`, { paddingTop: insets.top }]}>
      {/* Header */}
      <View style={tw`px-5 pt-4 pb-2`}>
        <Text style={tw`text-3xl font-extrabold text-gray-900`}>Journal</Text>
      </View>

      {/* Search */}
      <View style={tw`mx-5 mb-3`}>
        <TextInput
          style={tw`bg-white border border-gray-200 rounded-xl px-4 py-3 text-sm`}
          placeholder="Search entries…"
          placeholderTextColor="#9ca3af"
          value={search}
          onChangeText={setSearch}
          returnKeyType="search"
        />
      </View>

      {loading ? (
        <ActivityIndicator style={tw`mt-10`} size="large" color="#6366f1" />
      ) : entries.length === 0 ? (
        <View style={tw`items-center mt-16`}>
          <Text style={tw`text-gray-400 text-base`}>
            {search ? "No matching entries" : "No journal entries yet"}
          </Text>
        </View>
      ) : (
        <FlatList
          data={entries}
          keyExtractor={(item) => item.id.toString()}
          contentContainerStyle={tw`px-5 pb-32`}
          renderItem={({ item }) => {
            const { day, month, dayName } = parseDate(item.entry_date);
            return (
              <Pressable
                onPress={() => router.push("/new-entry" as any)}
                style={tw`bg-white border border-gray-200 rounded-xl p-4 mb-3`}
              >
                <View style={tw`flex-row items-center gap-3 mb-2`}>
                  <Text style={tw`text-2xl font-extrabold text-indigo-600`}>
                    {day}
                  </Text>
                  <View>
                    <Text style={tw`text-xs text-gray-400 uppercase tracking-wide`}>
                      {month}
                    </Text>
                    <Text style={tw`text-xs text-gray-400 uppercase tracking-wide`}>
                      {dayName}
                    </Text>
                  </View>
                </View>
                <Text style={tw`text-sm text-gray-600`} numberOfLines={3}>
                  {item.content}
                </Text>
              </Pressable>
            );
          }}
        />
      )}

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
