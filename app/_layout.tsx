import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ThemeProvider, DarkTheme } from '@react-navigation/native';
import { GlobalProvider } from '../context/GlobalContext';
import { View } from 'react-native';
import '../global.css';

export default function RootLayout() {
  return (
    <ThemeProvider value={DarkTheme}>
    <GlobalProvider>
      <SafeAreaProvider>
        <View style={{ flex: 1, backgroundColor: '#121212' }}>
        <StatusBar style="light" />
        <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: '#121212' } }}>
          <Stack.Screen name="index" />
          <Stack.Screen name="(tabs)" options={{ animation: 'fade' }} />
        </Stack>
        </View>
      </SafeAreaProvider>
    </GlobalProvider>
    </ThemeProvider>
  );
}
