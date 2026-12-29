// RHCM 12/01/2026: Helpers for passing photo file paths between screens via expo-router params.
//
// Why: In Expo Go the app's files live in a folder literally named "%40<owner>%2F<slug>", so a photo URI looks like
//   file:///.../ExperienceData/%2540doomjay09%252FPrefPic/tempImage_123.jpg
// expo-router (SDK 58) decodes params once, and the screens then called decodeURIComponent() again. Each decode
// changes the path, so the file "disappeared" (ENOENT) on the preview screen even though the camera had saved it.
//
// Fix: encode once when sending (router decodes it back to the exact original), and when receiving, pick the
// candidate that actually exists on disk instead of blindly decoding again.
import { File } from "expo-file-system";
import { debugWarn } from "./debug";

// RHCM 12/08/2026: Saved pictures come back from GetProcedure as base64 "data:image/jpeg;base64,..." strings that are
// hundreds of KB long. Passing those through router params made every tap on a picture slow (QA 1.1.9 item 6).
// Instead, keep the image in memory and pass a short key ("mem:...") that resolvePhotoUriParam() turns back
// into the image.
const MEMORY_PREFIX = "mem:";
const MAX_STASHED_IMAGES = 10;
const imageMemory = new Map<string, string>();

/** Use when navigating with a picture that may be a big base64 data URI. Returns a short param value. */
export const stashImageForNavigation = (uri: string | null | undefined): string => {
  if (!uri) return "";
  if (!uri.startsWith("data:")) return encodePhotoUriParam(uri); // file:// or https:// - small, pass as before
  const key = `${MEMORY_PREFIX}${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  imageMemory.set(key, uri);
  // Keep memory bounded: drop the oldest entries.
  while (imageMemory.size > MAX_STASHED_IMAGES) {
    const oldest = imageMemory.keys().next().value;
    if (oldest === undefined) break;
    imageMemory.delete(oldest);
  }
  return key;
};

/** Use when putting a photo URI into router params. */
export const encodePhotoUriParam = (uri: string | null | undefined): string =>
  uri ? encodeURIComponent(uri) : "";

/** Use when reading a photo URI from router params. Returns the version that exists on disk (for file:// URIs). */
export const resolvePhotoUriParam = (raw: string | string[] | null | undefined): string | null => {
  const value = Array.isArray(raw) ? raw[0] : raw;
  if (!value) return null;

  // RHCM 12/08/2026: short key from stashImageForNavigation() -> the stored image
  if (value.startsWith(MEMORY_PREFIX)) {
    const stashed = imageMemory.get(value);
    if (!stashed) debugWarn("📷 Stashed image not found (app reloaded?):", value);
    return stashed ?? null;
  }

  const candidates: string[] = [value];
  try {
    const decoded = decodeURIComponent(value);
    if (decoded !== value) candidates.push(decoded);
  } catch {
    // value had a stray "%" that isn't valid encoding - keep it as-is
  }
  // If the sender didn't encode, the router's decode already stripped one level (%2540 -> %40). Re-encoding "%"
  // recovers the real on-disk path in that case.
  if (value.includes("%")) candidates.push(value.replace(/%/g, "%25"));

  // Only local files can be checked; remote/base64 URIs are returned unchanged.
  if (!value.startsWith("file://") && !candidates.some((c) => c.startsWith("file://"))) {
    // Same as the old decodeURIComponent() behaviour for remote/base64 images.
    return candidates[1] ?? value;
  }

  for (const candidate of candidates) {
    try {
      if (candidate.startsWith("file://") && new File(candidate).exists) return candidate;
    } catch {
      // not a valid path for File - try the next candidate
    }
  }
  debugWarn("📷 Photo file not found for any form of:", value);
  return value;
};
