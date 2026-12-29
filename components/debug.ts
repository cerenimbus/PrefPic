// RHCM 12/01/2026: App-wide debug switch, same idea as $debugflag in the PHP API.
//   debugflag = 1  -> show the diagnostic logs (📷 / 🖼️ / 🔹 photo-flow logs, etc.)
//   debugflag = 0  -> hide them
export const debugflag: 0 | 1 = 1;

/** console.log that only prints when debugflag = 1. */
export const debugLog = (...args: unknown[]) => {
  if (debugflag === 1) console.log(...args);
};

/** console.warn that only prints when debugflag = 1. */
export const debugWarn = (...args: unknown[]) => {
  if (debugflag === 1) console.warn(...args);
};
