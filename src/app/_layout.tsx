import { SplashScreen, Stack } from 'expo-router';
import { SQLiteProvider } from 'expo-sqlite';
import { StatusBar } from 'expo-status-bar';
import * as SystemUI from 'expo-system-ui';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { DB_NAME } from '../data/db';
import { initDatabase } from '../data/init';
import { AppProvider } from '../features/app/AppProvider';
import '../features/app/config';
import { t } from '../strings/de';
import { palettes, useTheme } from '../theme';
import { Text } from '../ui/Text';

SplashScreen.preventAutoHideAsync().catch(() => undefined);

function Navigation() {
  const { colors, scheme } = useTheme();
  useEffect(() => {
    SystemUI.setBackgroundColorAsync(colors.bg).catch(() => undefined);
    SplashScreen.hideAsync().catch(() => undefined);
  }, [colors.bg]);
  return (
    <>
      <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg }, animation: 'slide_from_right' }}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="add" options={{ presentation: 'modal', animation: 'slide_from_bottom' }} />
      </Stack>
    </>
  );
}

function DatabaseError({ error }: { error: Error }) {
  const newer = /newer/.test(error.message);
  return (
    <View style={{ flex: 1, backgroundColor: palettes.light.bg, padding: 32, justifyContent: 'center' }}>
      <Text variant="title2">{t.errors.dbTitle}</Text>
      <Text variant="body" muted style={{ marginTop: 12 }}>
        {newer ? t.errors.dbNewer : t.errors.dbText}
      </Text>
      <Text variant="meta" muted style={{ marginTop: 24 }} selectable>
        {error.message}
      </Text>
    </View>
  );
}

export default function RootLayout() {
  const [dbError, setDbError] = useState<Error | null>(null);
  useEffect(() => {
    if (dbError) SplashScreen.hideAsync().catch(() => undefined);
  }, [dbError]);
  return (
    <SafeAreaProvider>
      {dbError ? (
        <DatabaseError error={dbError} />
      ) : (
        <SQLiteProvider databaseName={DB_NAME} onInit={initDatabase} onError={setDbError}>
          <AppProvider>
            <Navigation />
          </AppProvider>
        </SQLiteProvider>
      )}
    </SafeAreaProvider>
  );
}
