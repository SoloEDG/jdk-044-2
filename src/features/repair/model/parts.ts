import type { StrikeKind } from "../../../shared/types";

export type PartSlot = "weight" | "reed" | "damper" | "washer";
export type Confidence = "measured" | "estimated";
export type OvertoneVector = readonly [number, number, number, number];

/** 黄铜钟的四个规定泛音，以基音为 0 音分的相对音分表示。 */
export const REQUIRED_PARTIALS: OvertoneVector = [0, 6, -5, 3];
export const PARTIAL_NAMES = ["基音 P1", "第二峰 P2", "第三峰 P3", "第四峰 P4"];

/**
 * 零件只有在槽位与钟体孔位相符时才能同时装配。
 * 钟体的有效槽位共 5 个：配重座 2、簧片槽 1、阻尼槽 1、衬垫孔 1（衬垫不改变共振峰）。
 */
export const SLOT_CAPACITY: Record<PartSlot, number> = {
  weight: 2,
  reed: 1,
  damper: 1,
  washer: 1,
};

export interface Part {
  id: string;
  name: string;
  slot: PartSlot;
  /** 仅孔位相合、但不落在声学共振回路上的衬垫类零件。 */
  ductOnly: boolean;
  stock: number;
  light: OvertoneVector;
  heavy: OvertoneVector;
  /** 轻敲下的振幅衰减系数，越小尾音越短。 */
  damp: number;
  confidence: Confidence;
  /** 标称为估算值时，实测第二峰允许的偏差（音分）。 */
  tolerance?: number;
  note: string;
}

export const PARTS: Part[] = [
  {
    id: "w1",
    name: "炮铜低配重",
    slot: "weight",
    ductOnly: false,
    stock: 1,
    light: [0, 3, 1, 0],
    heavy: [0, 3, 1, 0],
    damp: 0.9,
    confidence: "measured",
    note: "低频最稳，衰减中等。",
  },
  {
    id: "w2",
    name: "铅芯薄垫片",
    slot: "weight",
    ductOnly: false,
    stock: 1,
    light: [0, 0, -2, 1],
    heavy: [0, 0, -2, 1],
    damp: 0.95,
    confidence: "measured",
    note: "重敲时第二峰不上飘，尾音偏长。",
  },
  {
    id: "w3",
    name: "钢制厚垫片",
    slot: "weight",
    ductOnly: false,
    stock: 1,
    light: [0, 1, -2, 1],
    heavy: [0, 1, -2, 1],
    damp: 0.9,
    confidence: "measured",
    note: "加重基音底座。",
  },
  {
    id: "w4",
    name: "黄铜盖板配重",
    slot: "weight",
    ductOnly: false,
    stock: 1,
    light: [0, 2, 1, -1],
    heavy: [0, 2, 1, -1],
    damp: 0.95,
    confidence: "measured",
    note: "单用无法压低第二峰。",
  },
  {
    id: "w5",
    name: "旧铅块（未校准）",
    slot: "weight",
    ductOnly: false,
    stock: 1,
    light: [0, -1, -3, 3],
    heavy: [0, 2, -3, 3],
    damp: 0.9,
    confidence: "estimated",
    tolerance: 4,
    note: "轻敲与重敲的基音、第三、第四峰读数一致；重敲第二峰耦合强度未实测，标称在 +2 音分附近 ±4 漂移。",
  },
  {
    id: "w6",
    name: "短头配重（缺货）",
    slot: "weight",
    ductOnly: false,
    stock: 0,
    light: [0, 4, -2, 2],
    heavy: [0, 4, -2, 2],
    damp: 0.9,
    confidence: "measured",
    note: "库存为 0，钳口也不合孔位。",
  },
  {
    id: "r1",
    name: "旧簧片",
    slot: "reed",
    ductOnly: false,
    stock: 1,
    light: [0, 3, -2, 1],
    heavy: [0, 3, -2, 1],
    damp: 0.95,
    confidence: "measured",
    note: "重敲时泛音几乎不漂移。",
  },
  {
    id: "r2",
    name: "黄铜簧片",
    slot: "reed",
    ductOnly: false,
    stock: 1,
    light: [0, 4, -3, 0],
    heavy: [0, 4, -3, 0],
    damp: 0.95,
    confidence: "measured",
    note: "阻尼偏硬，尾音不易收。",
  },
  {
    id: "r3",
    name: "阻尼簧片",
    slot: "reed",
    ductOnly: false,
    stock: 1,
    light: [0, 1, 1, -2],
    heavy: [0, 1, 1, -2],
    damp: 0.8,
    confidence: "measured",
    note: "缩短尾音，但也带走第四峰。",
  },
  {
    id: "r4",
    name: "软铜簧片",
    slot: "reed",
    ductOnly: false,
    stock: 1,
    light: [0, -1, 0, 1],
    heavy: [0, -1, 4, 1],
    damp: 0.9,
    confidence: "measured",
    note: "重敲时第二峰耦合上飘。",
  },
  {
    id: "d1",
    name: "羊毛阻尼垫",
    slot: "damper",
    ductOnly: false,
    stock: 1,
    light: [0, 0, -2, 1],
    heavy: [0, 0, -2, 1],
    damp: 0.5,
    confidence: "measured",
    note: "尾音短，主音不受影响。",
  },
  {
    id: "d2",
    name: "软毡阻尼垫",
    slot: "damper",
    ductOnly: false,
    stock: 1,
    light: [0, -1, -1, 3],
    heavy: [0, -1, -1, 3],
    damp: 0.85,
    confidence: "measured",
    note: "阻尼温和。",
  },
  {
    id: "d3",
    name: "薄革阻尼垫",
    slot: "damper",
    ductOnly: false,
    stock: 1,
    light: [0, 2, -2, 1],
    heavy: [0, 2, -2, 1],
    damp: 0.7,
    confidence: "measured",
    note: "微抬第二峰。",
  },
  {
    id: "d4",
    name: "硬木阻尼垫",
    slot: "damper",
    ductOnly: false,
    stock: 1,
    light: [0, 1, 0, -2],
    heavy: [0, 1, 0, -2],
    damp: 0.6,
    confidence: "measured",
    note: "只压第四峰。",
  },
  {
    id: "m6",
    name: "黄铜衬垫",
    slot: "washer",
    ductOnly: true,
    stock: 1,
    light: [0, 0, 0, -2],
    heavy: [0, 0, 0, -2],
    damp: 0.9,
    confidence: "measured",
    note: "孔位相合，但不进入共振回路，不改变任一泛音。",
  },
];

export function partById(id: string) {
  return PARTS.find((p) => p.id === id);
}

export function partVector(part: Part, strike: StrikeKind): OvertoneVector {
  return strike === "heavy" ? part.heavy : part.light;
}
