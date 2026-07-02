import type { EntropyProfile, ScenarioPack } from "../types/scenarioPack.ts";

export function applyEntropyProfile(pack: ScenarioPack, entropyProfile?: EntropyProfile): ScenarioPack {
  if (!entropyProfile) return pack;
  return { ...pack, entropyProfile };
}
