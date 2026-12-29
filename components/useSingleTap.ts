// RHCM 12/08/2026: Shared guard against double taps (QA 1.1.9 item 6: "tapping multiple times opens the same
// screen multiple times"). Wrap a button handler with it; extra taps are ignored until the handler finishes plus a
// short cooldown. The lock is also released whenever the screen comes back into focus (e.g. after router.back()).
//
// Usage:
//   const singleTap = useSingleTap();
//   <TouchableOpacity onPress={singleTap(handleAddProcedure)} />
import { useCallback, useRef } from "react";
import { useFocusEffect } from "expo-router";

export function useSingleTap(cooldownMs = 800) {
  const lockedRef = useRef(false);

  useFocusEffect(
    useCallback(() => {
      lockedRef.current = false;
    }, [])
  );

  return useCallback(
    <A extends unknown[]>(handler: (...args: A) => unknown) =>
      async (...args: A) => {
        if (lockedRef.current) return;
        lockedRef.current = true;
        try {
          await handler(...args);
        } finally {
          setTimeout(() => {
            lockedRef.current = false;
          }, cooldownMs);
        }
      },
    [cooldownMs]
  );
}
