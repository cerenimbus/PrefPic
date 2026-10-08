// RHCM 5/28/2026: Safety net for JSON.parse on AsyncStorage data.
// If the stored value is missing, null, or corrupted, return the fallback
// instead of throwing. Use this anywhere we read JSON from AsyncStorage.

export function safeJsonParse<T>(raw: string | null | undefined, fallback: T): T {
  if (raw == null) return fallback;
  try {
    const parsed = JSON.parse(raw);
    return parsed as T;
  } catch (error) {
    console.error("safeJsonParse: failed to parse stored JSON, using fallback", error);
    return fallback;
  }
}
