import { Caveat_500Medium, Caveat_700Bold } from '@expo-google-fonts/caveat';
import { Lora_400Regular_Italic, Lora_500Medium, Lora_700Bold } from '@expo-google-fonts/lora';
import { Nunito_400Regular, Nunito_600SemiBold, Nunito_800ExtraBold } from '@expo-google-fonts/nunito';
import { SpecialElite_400Regular } from '@expo-google-fonts/special-elite';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { Txt } from '@/components/ui/Txt';
import { AppProvider, useApp } from '@/context/app';
import { getDb } from '@/db/database';
import { ensureDirs } from '@/lib/files';

SplashScreen.preventAutoHideAsync().catch(() => {});

function Boot({ children }: { children: ReactNode }) {
  const { prefsReady, theme } = useApp();
  const [fontsLoaded, fontError] = useFonts({
    Caveat_500Medium,
    Caveat_700Bold,
    Lora_400Regular_Italic,
    Lora_500Medium,
    Lora_700Bold,
    Nunito_400Regular,
    Nunito_600SemiBold,
    Nunito_800ExtraBold,
    SpecialElite_400Regular,
  });
  const [dbReady, setDbReady] = useState(false);
  const [dbError, setDbError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        ensureDirs();
        await getDb();
        if (alive) setDbReady(true);
      } catch (e) {
        if (alive) setDbError(e instanceof Error ? e.message : String(e));
      }
    })();
    return () => {
      alive = false;
    };
  }, []);

  const ready = (fontsLoaded || !!fontError) && prefsReady && (dbReady || !!dbError);
  useEffect(() => {
    if (ready) SplashScreen.hideAsync().catch(() => {});
  }, [ready]);

  if (!ready) return null;
  if (dbError) {
    return (
      <View style={[styles.center, { backgroundColor: theme.bg }]}>
        <Txt v="handBig">Something went wrong</Txt>
        <Txt tone="soft" style={{ textAlign: 'center' }}>
          Pocket Journal could not open its local database.{'\n'}
          {dbError}
        </Txt>
      </View>
    );
  }
  return <>{children}</>;
}

function Navigator() {
  const { theme } = useApp();
  return (
    <>
      <StatusBar style="dark" />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: theme.bg }, animation: 'slide_from_right' }}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="memory/form" options={{ presentation: 'modal', animation: 'slide_from_bottom' }} />
        <Stack.Screen name="studio/editor" options={{ gestureEnabled: false }} />
      </Stack>
    </>
  );
}

export default function RootLayout() {
  return (
    <GestureHandlerRootView style={styles.flex}>
      <SafeAreaProvider>
        <AppProvider>
          <Boot>
            <Navigator />
          </Boot>
        </AppProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32, gap: 12 },
});
