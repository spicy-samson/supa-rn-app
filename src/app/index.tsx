import { supabase } from "@/lib/supabase";
import { useEffect, useState } from "react";
import { FlatList, Text, View } from "react-native";
import tw from "twrnc";

type Instrument = {
  id: number;
  name: string;
};

export default function App() {
  const [instruments, setInstruments] = useState<Instrument[]>([]);

  useEffect(() => {
    getInstruments();
  }, []);

  async function getInstruments() {
    const { data } = await supabase.from("instruments").select();
    if (data) setInstruments(data);
  }

  return (
    <View style={tw`flex-1 bg-white pt-14 px-4`}>
      <Text style={tw`text-2xl font-bold mb-4`}>Instruments</Text>
      <FlatList
        data={instruments}
        keyExtractor={(item) => item.id.toString()}
        renderItem={({ item }) => (
          <View style={tw`py-4 border-b border-gray-200`}>
            <Text style={tw`text-base text-gray-800`}>{item.name}</Text>
          </View>
        )}
      />
    </View>
  );
}
