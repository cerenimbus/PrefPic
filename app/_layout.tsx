import { Stack, useSegments } from "expo-router";
import { AuthProvider } from "../context/AuthContext";
// RHCM 5/28/2026: Added SafeAreaProvider so SafeAreaView/useSafeAreaInsets from
// react-native-safe-area-context can actually read the device insets. Without
// this provider every safe-area-context consumer falls back to zero, which is
// why content was sliding under the notch. Also added expo-status-bar so the
// status bar style is explicit (default was sometimes white text on white bg
// on Android).
import { SafeAreaProvider } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";

export default function RootLayout() {
  const segments = useSegments();
  // RHCM 5/28/2026: Removed per-navigation console.log (fired on every route change).
  // console.log("Current Route:", segments);
  return (
    <SafeAreaProvider>
      <StatusBar style="dark" />
    <AuthProvider>
      <Stack>
        <Stack.Screen name="loading" options={{ headerShown: false }} />
        <Stack.Screen name="index" options={{ headerShown: false }} />
        <Stack.Screen name="addPearls" options={{ headerShown: false }} />
        <Stack.Screen name="procedureReviewSummary" options={{ headerShown: false }} />
        <Stack.Screen name="viewProcedure" options={{ headerShown: false }} />
        <Stack.Screen name="reviewImage" options={{ headerShown: false }} />
        <Stack.Screen name="sign-in" options={{ headerShown: false }} />
        <Stack.Screen name="forgotpassword" options={{ headerShown: false }} />
        <Stack.Screen name="viewEditPicture" options={{ headerShown: false }} />
        <Stack.Screen name="retakePicture" options={{ headerShown: false }} />
        <Stack.Screen name="addProcedure" options={{ headerShown: false }} />
        <Stack.Screen name="library" options={{ headerShown: false }} />
        <Stack.Screen name="second_library" options={{ headerShown: false }} />
        <Stack.Screen name="camera" options={{ headerShown: false }} />
        <Stack.Screen name="startpage" options={{ headerShown: false }} />
        <Stack.Screen name="editPictureText" options={{ headerShown: false }} />
        <Stack.Screen name="enterTeamMember" options={{ headerShown: false }} />
        <Stack.Screen name="addTeamMember" options={{ headerShown: false }} />
        <Stack.Screen name="addTeamMemberDisplay" options={{ headerShown: false }} />
        <Stack.Screen name="teamMember" options={{ headerShown: false }} />
        <Stack.Screen name="feedback" options={{ headerShown: false }} />
        <Stack.Screen name="help" options={{ headerShown: false }} />
        <Stack.Screen name="createAccount" options={{ headerShown: false }} />
        <Stack.Screen name="completeDemo" options={{ headerShown: false }} />
        <Stack.Screen name="mainAccountPage" options={{ headerShown: false }} />
      </Stack>
    </AuthProvider>
    </SafeAreaProvider>
  );
}
