import { supabase } from "@/lib/supabase";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Pressable,
  RefreshControl,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import tw from "twrnc";

type Instrument = {
  id: number;
  name: string;
  created_at: string;
};

export default function LearnScreen() {
  const insets = useSafeAreaInsets();
  const [instruments, setInstruments] = useState<Instrument[]>([]);
  const [newName, setNewName] = useState("");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    fetchInstruments();
  }, []);

  async function fetchInstruments() {
    setLoading(true);
    const { data, error } = await supabase
      .from("instruments")
      .select("*")
      .order("created_at", { ascending: false });

    if (error) {
      Alert.alert("Error", error.message);
      console.error("ERROR:", error.message)
    } else {
      setInstruments(data ?? []);
    }
    setLoading(false);
  }

  async function onRefresh() {
    setRefreshing(true);
    await fetchInstruments();
    setRefreshing(false);
  }

  async function addInstrument() {
    const trimmed = newName.trim();
    if (!trimmed) return;

    const { error } = await supabase
      .from("instruments")
      .insert({ name: trimmed });

    if (error) {
      Alert.alert("Error", error.message);
      return;
    }
    setNewName("");
    await fetchInstruments();
  }

  async function deleteInstrument(id: number) {
    const { error } = await supabase
      .from("instruments")
      .delete()
      .eq("id", id);

    if (error) {
      Alert.alert("Error", error.message);
      return;
    }
    setInstruments((prev) => prev.filter((i) => i.id !== id));
  }

  function confirmDelete(item: Instrument) {
    Alert.alert("Delete", `Remove "${item.name}"?`, [
      { text: "Cancel", style: "cancel" },
      { text: "Delete", style: "destructive", onPress: () => deleteInstrument(item.id) },
    ]);
  }

  return (
    <View style={[tw`flex-1 bg-gray-50`, { paddingTop: insets.top }]}>
      {/* Header */}
      <View style={tw`px-5 pt-4 pb-2`}>
        <Text style={tw`text-3xl font-bold text-gray-900`}>Learn</Text>
        <Text style={tw`text-sm text-gray-500 mt-1`}>
          RN basics: state, lists, inputs, Supabase CRUD
        </Text>
      </View>

      {/* Add form — TextInput + Pressable */}
      <View style={tw`flex-row items-center px-5 py-3 gap-2`}>
        <TextInput
          style={tw`flex-1 bg-white border border-gray-300 rounded-xl px-4 py-3 text-base`}
          placeholder="New instrument..."
          placeholderTextColor="#9ca3af"
          value={newName}
          onChangeText={setNewName}
          onSubmitEditing={addInstrument}
          returnKeyType="done"
        />
        <Pressable
          onPress={addInstrument}
          style={({ pressed }) => [
            tw`bg-indigo-600 rounded-xl px-5 py-3`,
            pressed && tw`opacity-70`,
          ]}
        >
          <Text style={tw`text-white font-semibold text-base`}>Add</Text>
        </Pressable>
      </View>

      {/* List — FlatList + RefreshControl + loading state */}
      {loading ? (
        <ActivityIndicator style={tw`mt-10`} size="large" color="#6366f1" />
      ) : (
        <FlatList
          data={instruments}
          keyExtractor={(item) => item.id.toString()}
          contentContainerStyle={tw`px-5 pb-10`}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
          }
          ListEmptyComponent={
            <View style={tw`items-center mt-16`}>
              <Text style={tw`text-gray-400 text-base`}>No instruments yet</Text>
              <Text style={tw`text-gray-300 text-sm mt-1`}>Add one above!</Text>
            </View>
          }
          renderItem={({ item }) => (
            <Pressable
              onLongPress={() => confirmDelete(item)}
              style={({ pressed }) => [
                tw`bg-white rounded-xl px-4 py-4 mb-2 shadow-sm`,
                pressed && tw`bg-gray-100`,
              ]}
            >
              <Text style={tw`text-base font-medium text-gray-800`}>
                {item.name}
              </Text>
              <Text style={tw`text-xs text-gray-400 mt-1`}>
                {new Date(item.created_at).toLocaleDateString()}
              </Text>
            </Pressable>
          )}
        />
      )}
    </View>
  );
}
