import { Platform } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import constants from "expo-constants";
import * as Device from "expo-device";

// RHCM 10/02/2026: Normalize auth persistence across the app so the demo/account flow does not lose its authorization code when screens read different storage keys.
export const AUTH_STORAGE_KEYS = ["authorizationCode", "AUTH_CODE"] as const;

// RHCM 10/02/2026: Read the first valid stored auth code from either key so the live app and demo flow share the same session state.
export const readStoredAuthorizationCode = async (): Promise<string | null> => {
  for (const key of AUTH_STORAGE_KEYS) {
    const value = await AsyncStorage.getItem(key);
    if (value && value.trim()) {
      return value;
    }
  }

  return null;
};

export const persistAuthorizationCode = async (code: string) => {
  const normalizedCode = code ?? "";
  await AsyncStorage.setItem("authorizationCode", normalizedCode);
  await AsyncStorage.setItem("AUTH_CODE", normalizedCode);
};

export const getDeviceID = async () => {
  const fallbackId =
    Device.modelId ||
    Device.modelName ||
    Device.osBuildId ||
    Device.osVersion ||
    constants.expoConfig?.hostUri ||
    constants.installationId ||
    constants.sessionId ||
    "unknown-device";

  return {
    id: String(fallbackId),
    type: Platform.OS === "ios" ? "iOS" : "Android",
    model: Device.modelName || Device.modelId || "",
    version: String(Device.osVersion || Platform.Version || ""),
    softwareVersion: String(Device.osVersion || ""),
  };
};