import type { StrikeKind } from "../../../shared/types";
import {
  PARTIAL_NAMES,
  REQUIRED_PARTIALS,
  SLOT_CAPACITY,
  partById,
  partVector,
  type OvertoneVector,
  type Part,
  type PartSlot,
} from "./parts";

export interface PartIssue {
  partId: string;
  kind: "missing" | "slot" | "duplicate";
  detail: string;
}

export interface SlotState {
  slot: PartSlot;
  capacity: number;
  fitted: number;
  ok: boolean;
}

export interface PartialReading {
  index: number;
  name: string;
  required: number;
  light: number;
  heavy: number;
  lightDelta: number;
  heavyDelta: number;
  split: number;
  uncertain: boolean;
  tolerance: number;
}

export interface Assessment {
  fitted: Part[];
  washer: Part | null;
  issues: PartIssue[];
  slots: SlotState[];
  fitOk: boolean;
  stocked: boolean;
  stockIssues: string[];
  partials: PartialReading[];
  lightOk: boolean;
  heavyOk: boolean;
  uncertainOk: boolean;
  requiredOk: boolean;
  decaySeconds: number;
  nominalDecaySeconds: number;
  uncertainParts: Part[];
  exact: boolean;
  nominalMatch: boolean;
  signature: string;
}

const round = (v: number, digits = 1) => {
  const f = 10 ** digits;
  return Math.round(v * f) / f;
};

function tailSeconds(damp: number) {
  // 0.5 阻尼系数对应约 0.9 秒尾音；硬垫片约 2 秒。
  return 0.9 * (0.5 / damp);
}

function signatureOf(partials: OvertoneVector, decay: number) {
  return `${partials.join("·")}｜${round(decay, 2)}s`;
}

export function sumVectors(
  parts: Part[],
  strike: StrikeKind,
): OvertoneVector {
  const total = [0, 0, 0, 0];
  for (const part of parts)
    partVector(part, strike).forEach((value, index) => {
      total[index] += value;
    });
  return total as unknown as OvertoneVector;
}

export function assessAssembly(partIds: string[]): Assessment {
  const fitted: Part[] = [];
  const issues: PartIssue[] = [];
  const stockIssues: string[] = [];
  const counts = new Map<PartSlot, number>();
  for (const id of partIds) {
    const part = partById(id);
    if (!part) continue;
    const used = counts.get(part.slot) ?? 0;
    if (used >= SLOT_CAPACITY[part.slot])
      issues.push({
        partId: id,
        kind: "slot",
        detail: `${part.name} 的孔位已满（${part.slot} 最多 ${SLOT_CAPACITY[part.slot]} 件）。`,
      });
    counts.set(part.slot, used + 1);
    if (part.stock < 1)
      stockIssues.push(`${part.name}：库存 0，无法装配。`);
    fitted.push(part);
  }
  const seen = new Map<string, number>();
  for (const part of fitted) {
    const used = (seen.get(part.id) ?? 0) + 1;
    seen.set(part.id, used);
    if (used > part.stock)
      stockIssues.push(
        `${part.name}：需要 ${used} 件，库存仅 ${part.stock} 件。`,
      );
  }
  const acoustic = fitted.filter((p) => !p.ductOnly);
  const washers = fitted.filter((p) => p.ductOnly);
  const washer = washers[0] ?? null;
  const light = sumVectors(acoustic, "light");
  const heavy = sumVectors(acoustic, "heavy");
  const damp = acoustic.reduce((acc, part) => acc * part.damp, 1);
  const decaySeconds = round(tailSeconds(damp), 1);
  const uncertainParts = acoustic.filter((p) => p.confidence === "estimated");
  const partials: PartialReading[] = REQUIRED_PARTIALS.map((required, index) => {
    const tol = Math.max(
      0,
      ...uncertainParts.map((p) => p.tolerance ?? 0),
    );
    const lightDelta = light[index] - required;
    const heavyDelta = heavy[index] - required;
    return {
      index,
      name: PARTIAL_NAMES[index],
      required,
      light: light[index],
      heavy: heavy[index],
      lightDelta,
      heavyDelta,
      split: Math.abs(heavy[index] - light[index]),
      uncertain: index === 1 && uncertainParts.length > 0,
      tolerance: tol,
    };
  });
  const lightOk = partials.every((p) => Math.abs(p.lightDelta) === 0);
  const heavyOk = partials.every((p) => Math.abs(p.heavyDelta) === 0);
  const uncertainOk = partials.every((p) => {
    const allowed = p.uncertain ? p.tolerance : 0;
    return Math.abs(p.heavyDelta) <= allowed;
  });
  const slotOk = (["weight", "reed", "damper", "washer"] as PartSlot[]).every(
    (slot) => (counts.get(slot) ?? 0) <= SLOT_CAPACITY[slot],
  );
  const slots: SlotState[] = (
    ["weight", "reed", "damper", "washer"] as PartSlot[]
  ).map((slot) => {
    const fittedCount = counts.get(slot) ?? 0;
    return {
      slot,
      capacity: SLOT_CAPACITY[slot],
      fitted: fittedCount,
      ok: fittedCount <= SLOT_CAPACITY[slot],
    };
  });
  const fitOk = slotOk && issues.length === 0;
  const stocked = stockIssues.length === 0;
  const exact = lightOk && heavyOk && fitOk && stocked;
  const nominalMatch = uncertainOk && fitOk && stocked && lightOk;
  return {
    fitted,
    washer,
    issues,
    slots,
    fitOk,
    stocked,
    stockIssues,
    partials,
    lightOk,
    heavyOk,
    requiredOk: lightOk && heavyOk,
    uncertainOk,
    decaySeconds,
    nominalDecaySeconds: decaySeconds,
    uncertainParts,
    exact,
    nominalMatch,
    signature: signatureOf(light, decaySeconds),
  };
}

export function describeDelta(value: number) {
  if (value === 0) return "0";
  return value > 0 ? `+${value}` : `${value}`;
}

/** 对比两套装法：返回主音是否相同、第二峰与尾音差别。 */
export function compareAssemblies(a: string[], b: string[]) {
  const left = assessAssembly(a),
    right = assessAssembly(b);
  const sameFundamental =
    left.partials[0].light === right.partials[0].light &&
    left.partials[0].heavy === right.partials[0].heavy;
  const secondPeakGap =
    left.partials[1].heavy - right.partials[1].heavy;
  const decayGap = round(left.decaySeconds - right.decaySeconds, 1);
  return {
    left,
    right,
    sameFundamental,
    secondPeakGap,
    decayGap,
    distinguishable: secondPeakGap !== 0 || decayGap !== 0,
  };
}
