import type {
  RepairRecord,
  SoundSource,
  StrikeKind,
} from "../../../shared/types";
import { toneForSource } from "./oscillator";
import { partialTone } from "../../repair/lib/sound";

/** 已维修的钟在房间里的实际发声：每次发声按周期序号交替轻敲/重敲。 */
export function strikeForCycle(
  source: SoundSource,
  time: number,
  repairs: Record<string, RepairRecord> | undefined,
): StrikeKind {
  if (!repairs?.[source.id]) return "light";
  const cycle = Math.floor(
    (time + source.phase) / Math.max(source.interval, 0.001),
  );
  return cycle % 2 === 0 ? "light" : "heavy";
}

/** 已确认维修的钟：房间实际发声使用维修后的泛音与尾音，替代原始单音。 */
export function toneForSourceWithRepair(
  source: SoundSource,
  repair: RepairRecord | null,
  sampleRate: number,
  strike: StrikeKind = "light",
) {
  if (!repair) return toneForSource(source, sampleRate);
  const partials = strike === "heavy" ? repair.heavyPartials : repair.partials;
  return partialTone(
    partials as [number, number, number, number],
    source.pitch,
    Math.max(repair.decaySeconds, 0.2),
    strike,
    sampleRate,
  );
}

/** 一次实际发声的采样长度：维修后的钟以其尾音为准。 */
export function playbackSecondsFor(
  source: SoundSource,
  repair: RepairRecord | null,
) {
  return repair ? Math.max(repair.decaySeconds, 0.2) : source.duration;
}
