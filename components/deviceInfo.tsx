import { Platform } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import constants from "expo-constants";
import * as Device from "expo-device";
import * as Application from "expo-application"; // RHCM 12/08/2026: phone's unique ID (see getUniqueDeviceId)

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

// RHCM 12/08/2026: Use the phone's own unique ID instead of the phone MODEL.
// Before, DeviceID was Device.modelId (e.g. "iPhone14,5" or "SM-A366B"), so every phone of the same model sent the
// same DeviceID. AuthorizeDevice.php / CreateAccount.php look users up by device_ID, so testers on the same model got
// each other's accounts, procedures and pictures (QA report 1.1.9 (91), item 2).
//   Android: Settings.Secure.ANDROID_ID (unique per device + app signing key)
//   iOS:     identifierForVendor (unique per device for Cerenimbus apps)
// The ID is saved once and reused so it never changes while the app is installed. If the OS can't give an ID
// (iOS can return null right after a reboot), a random one is generated and saved instead.
const DEVICE_ID_STORAGE_KEY = "uniqueDeviceID";
let cachedUniqueDeviceId: string | null = null;

const makeRandomId = () =>
  "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    return (c === "x" ? r : (r & 0x3) | 0x8).toString(16);
  });

const getUniqueDeviceId = async (): Promise<string> => {
  if (cachedUniqueDeviceId) return cachedUniqueDeviceId;

  try {
    const stored = await AsyncStorage.getItem(DEVICE_ID_STORAGE_KEY);
    if (stored && stored.trim()) {
      cachedUniqueDeviceId = stored;
      return stored;
    }
  } catch {
    // storage unavailable - fall through and get the ID from the OS
  }

  let id: string | null = null;
  try {
    if (Platform.OS === "android") {
      id = Application.getAndroidId();
    } else if (Platform.OS === "ios") {
      id = await Application.getIosIdForVendorAsync();
    }
  } catch (error) {
    console.warn("Could not read the device's unique ID:", error);
  }
  if (!id || !id.trim()) id = makeRandomId();

  cachedUniqueDeviceId = id;
  try {
    await AsyncStorage.setItem(DEVICE_ID_STORAGE_KEY, id);
  } catch {
    // not fatal - we'll read the same OS ID again next launch
  }
  return id;
};

export const getDeviceID = async () => {
  // RHCM 12/08/2026: Old model-based ID kept for reference (NOT unique - see above).
  // const fallbackId =
  //   Device.modelId ||
  //   Device.modelName ||
  //   Device.osBuildId ||
  //   Device.osVersion ||
  //   constants.expoConfig?.hostUri ||
  //   constants.installationId ||
  //   constants.sessionId ||
  //   "unknown-device";
  const uniqueId = await getUniqueDeviceId();

  return {
    id: uniqueId,
    type: Platform.OS === "ios" ? "iOS" : "Android",
    model: Device.modelName || Device.modelId || "",
    version: String(Device.osVersion || Platform.Version || ""),
    softwareVersion: String(Device.osVersion || ""),
  };
};