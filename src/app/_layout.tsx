import { Stack } from "expo-router";
import { DarkTheme, DefaultTheme, ThemeProvider } from "expo-router";
import { useEffect, useState } from "react";
import { ActivityIndicator, Text, useColorScheme, View } from "react-native";
import tw from "twrnc";

import { AnimatedSplashOverlay } from "@/components/animated-icon";
import { getDb } from "@/db";
import { entries, tasks } from "@/db/schema";

export default function RootLayout() {
  const colorScheme = useColorScheme();
  // Open the encrypted DB (fetch key from enclave, run migrations) before
  // any screen renders, so reads/writes never race an uninitialized DB.
  const [dbError, setDbError] = useState<string | null>(null);
  const [dbReady, setDbReady] = useState(false);

  useEffect(() => {
    getDb()
      .then(async (db) => {
        // TEMP debug — remove after verifying
        console.log("ENTRIES", JSON.stringify(await db.select().from(entries), null, 2));
        console.log("TASKS", JSON.stringify(await db.select().from(tasks), null, 2));
        setDbReady(true);
      })
      .catch((e) => setDbError(e?.message ?? String(e)));
  }, []);

  if (dbError) {
    return (
      <View style={tw`flex-1 items-center justify-center bg-gray-50 px-8`}>
        <Text style={tw`text-base text-red-600 text-center`}>
          Could not open your journal: {dbError}
        </Text>
      </View>
    );
  }

  if (!dbReady) {
    return (
      <View style={tw`flex-1 items-center justify-center bg-gray-50`}>
        <ActivityIndicator size="large" color="#6366f1" />
      </View>
    );
  }

  return (
    <ThemeProvider value={colorScheme === "dark" ? DarkTheme : DefaultTheme}>
      <AnimatedSplashOverlay />
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen
          name="new-entry"
          options={{ presentation: "modal", animation: "slide_from_bottom" }}
        />
      </Stack>
    </ThemeProvider>
  );
}
