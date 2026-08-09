import { expectDefined } from "@openclaw/normalization-core";
// The Control UI lobster pet has a CLI cousin: on roughly one day in sixteen
// the interactive banner gains a tiny ASCII lobster. The day comes from the
// shared lobster-day hash (the sidebar pet dresses up on the same days), so
// every surface agrees on the calendar and tests can pin dates.
import { isLobsterDay, lobsterDayHash } from "../shared/lobster-day.js";

const LOBSTER_ARTS: readonly string[] = [
  // Wings up, saying hi.
  ["   \\\\  //", "    ( o.o )", "    /|__|\\", "     ^  ^"].join("\n"),
  // Just the chick peeking over the nest rim.
  ["     ^   ^", "     (v v)", "  ~~~~~~~~~~~"].join("\n"),
] as const;

/**
 * Return the ASCII lobster for `now`'s calendar day, or null on non-lobster
 * days and in CI/test environments (banner tests assert exact bytes).
 */
export function pickCliLobsterArt(now: Date, env: NodeJS.ProcessEnv = process.env): string | null {
  if (env.CI || env.VITEST) {
    return null;
  }
  if (!isLobsterDay(now)) {
    return null;
  }
  return expectDefined(
    LOBSTER_ARTS[(lobsterDayHash(now) >>> 8) % LOBSTER_ARTS.length],
    "lobster arts entry at (lobster day hash(now) >>> 8) % lobster arts.length",
  );
}
