import { Stack } from 'expo-router'
import { StatusBar } from 'expo-status-bar'
import 'react-native-reanimated'
import { AppProviders } from '@/components/app-providers'
import { colors } from '@/constants/app-styles'

export default function RootLayout() {
  return (
    <AppProviders>
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: colors.bg },
          headerTintColor: colors.text,
          headerTitleStyle: { fontWeight: '800' },
          headerShadowVisible: false,
          contentStyle: { backgroundColor: colors.bg },
        }}
      >
        <Stack.Screen name="index" options={{ headerShown: false }} />
        <Stack.Screen name="pick" options={{ title: 'Pick a token' }} />
        <Stack.Screen name="setup" options={{ title: 'Set up the ride' }} />
        <Stack.Screen name="ride" options={{ title: 'Live ride' }} />
        <Stack.Screen name="exit" options={{ title: 'Exit' }} />
        <Stack.Screen name="history" options={{ title: 'Ride history' }} />
      </Stack>
      <StatusBar style="light" />
    </AppProviders>
  )
}
