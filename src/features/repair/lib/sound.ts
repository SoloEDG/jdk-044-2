import type {
  RepairRecord,
  SearchRecord,
  SearchSession,
  StrikeKind,
} from "../../../shared/types";
import { SLOT_CAPACITY, type OvertoneVector, type Part } from "../model/parts";

/** 从纯泛音向量生成可播放的采样：基音按音分偏移合成 4 个分音。 */
export function partialTone(
  partials: OvertoneVector,
  basePitch: number,
  seconds: number,
  strike: StrikeKind,
  sampleRate: number,
) {
  const n = Math.max(1, Math.floor(seconds * sampleRate));
  const data = new Float32Array(n);
  const voiceGain = strike === "heavy" ? 0.5 : 0.3;
  const attack = strike === "heavy" ? 0.006 : 0.004;
  const harmonics = [1, 2, 3, 4.2];
  const voiceWeight = [1, 0.55, 0.32, 0.2];
  for (let i = 0; i < n; i++) {
    const t = i / sampleRate;
    const envelope =
      Math.min(1, t / attack) * Math.exp(-t / (seconds * 0.35));
    let sample = 0;
    for (let k = 0; k < partials.length; k++) {
      const cents = k === 0 ? 0 : partials[k];
      const freq = basePitch * harmonics[k] * 2 ** (cents / 1200);
      sample +=
        Math.sin(2 * Math.PI * freq * t) * voiceWeight[k] * envelope;
    }
    data[i] = sample * voiceGain;
  }
  return data;
}

export function playPartials(
  ctx: AudioContext,
  partials: OvertoneVector,
  basePitch: number,
  decaySeconds: number,
  strike: StrikeKind,
  gain = 1,
) {
  const buffer = ctx.createBuffer(
    1,
    Math.max(1, Math.floor(decaySeconds * ctx.sampleRate)),
    ctx.sampleRate,
  );
  buffer
    .getChannelData(0)
    .set(partialTone(partials, basePitch, decaySeconds, strike, ctx.sampleRate));
  const source = ctx.createBufferSource(),
    volume = ctx.createGain(),
    panner = ctx.createStereoPanner();
  source.buffer = buffer;
  volume.gain.value = gain;
  panner.pan.value = 0;
  source.connect(volume).connect(panner).connect(ctx.destination);
  source.start();
  source.onended = () => {
    source.disconnect();
    volume.disconnect();
    panner.disconnect();
  };
  return source;
}

export function makeRepairRecord(
  sourceId: string,
  parts: Part[],
  partials: OvertoneVector,
  heavyPartials: OvertoneVector,
  decaySeconds: number,
  benchStrikes: number,
  nominalMatch: boolean,
  uncertainParts: string[],
): RepairRecord {
  return {
    sourceId,
    assemblyId: `asm-${Date.now().toString(36)}`,
    parts: parts.map((p) => p.id),
    partials: [...partials],
    heavyPartials: [...heavyPartials],
    decaySeconds,
    nominalMatch,
    uncertainParts,
    installedAt: Date.now(),
    benchStrikes,
  };
}

const SLOT_NAMES = {
  weight: "配重座",
  reed: "簧片槽",
  damper: "阻尼槽",
  washer: "衬垫孔",
} as const;

export function slotSummary(parts: Part[]) {
  const counts = new Map<string, number>();
  for (const part of parts) counts.set(part.slot, (counts.get(part.slot) ?? 0) + 1);
  return (["weight", "reed", "damper", "washer"] as const)
    .map(
      (slot) => `${SLOT_NAMES[slot]} ${counts.get(slot) ?? 0}/${SLOT_CAPACITY[slot]}`,
    )
    .join(" · ");
}

/** 把一次寻物会话固化为可审计的寻物记录；维修台试敲不进入该记录。 */
export function toSearchRecord(session: SearchSession): SearchRecord {
  return {
    id: session.id,
    challengeId: session.challengeId,
    startedAt: session.startedAt,
    endedAt: session.endedAt ?? Date.now(),
    status: session.status,
    foundIds: [...session.foundIds],
    events: session.events.map((event) => ({ ...event })),
  };
}
