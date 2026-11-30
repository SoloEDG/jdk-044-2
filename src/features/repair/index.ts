export { RepairBench } from "./ui/RepairBench";
export { PARTS, REQUIRED_PARTIALS, SLOT_CAPACITY, partById } from "./model/parts";
export type { Part, PartSlot } from "./model/parts";
export {
  assessAssembly,
  compareAssemblies,
  describeDelta,
  type Assessment,
} from "./model/assembly";
export { makeRepairRecord, playPartials, partialTone, toSearchRecord } from "./lib/sound";
