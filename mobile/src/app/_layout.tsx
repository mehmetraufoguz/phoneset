import { Stack } from "expo-router"
import { StatusBar } from "expo-status-bar"

// A screen opened by a link (the PC's QR code read with the system camera) still has the home screen under it, so there
// is always a way back.
export const unstable_settings = { initialRouteName: "index" }

export default function RootLayout() {
  return (
    <>
      <StatusBar style="auto" />
      <Stack>
        <Stack.Screen name="index" options={{ title: "phoneset" }} />
        <Stack.Screen name="pair" options={{ title: "Pair a PC" }} />
        <Stack.Screen name="settings" options={{ title: "Settings" }} />
        <Stack.Screen name="help" options={{ title: "How it works" }} />
        <Stack.Screen
          name="scan"
          options={{
            title: "Scan QR code",
            presentation: "modal",
            headerBackButtonDisplayMode: "minimal"
          }}
        />
        <Stack.Screen name="session" options={{ title: "Connected PC", gestureEnabled: false }} />
        <Stack.Screen name="more" options={{ title: "More" }} />
        <Stack.Screen name="subscription" options={{ title: "Camera subscription" }} />
      </Stack>
    </>
  )
}
