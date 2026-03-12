const isDebug =
  typeof process !== "undefined" &&
  (process.env.DEBUG_ONEBUCKET === "true" ||
    process.env.DEBUG_ONEBUCKET === "1");

export const logger = {
  debug(...args: unknown[]) {
    if (isDebug) {
      console.debug("[one-bucket]", ...args);
    }
  },

  info(...args: unknown[]) {
    if (isDebug) {
      console.info("[one-bucket]", ...args);
    }
  },

  warn(...args: unknown[]) {
    console.warn("[one-bucket]", ...args);
  },

  error(...args: unknown[]) {
    console.error("[one-bucket]", ...args);
  },
};
