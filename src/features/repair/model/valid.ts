import { PARTS } from "../model/parts";
import { assessAssembly } from "../model/assembly";

function combinations(ids: string[], size: number): string[][] {
  if (size === 0) return [[]];
  return ids.flatMap((id, index) =>
    combinations(ids.slice(index + 1), size - 1).map((rest) => [id, ...rest]),
  );
}

/**
 * 维修台可用的“另一位装法”：从零件表中穷举所有可装配、
 * 且轻敲与重敲都命中规定泛音的装法，自动保持与登记表一致。
 */
function findValidAssemblies(): string[][] {
  const ids = PARTS.filter((part) => part.stock >= 1).map((part) => part.id);
  const found: string[][] = [];
  for (let size = 1; size <= 5; size++)
    for (const combo of combinations(ids, size)) {
      const assessment = assessAssembly(combo);
      if (assessment.exact) found.push(combo);
    }
  return found;
}

const ASSEMBLIES = findValidAssemblies();

/** 去掉仅靠衬垫孔重复的同解，只保留真正的不同装法。 */
export const OTHER_VALID: string[][] = ASSEMBLIES.filter((combo) => {
  const acoustic = combo.filter(
    (id) => !PARTS.find((part) => part.id === id)?.ductOnly,
  );
  return (
    ASSEMBLIES.findIndex(
      (other) =>
        other
          .filter((id) => !PARTS.find((part) => part.id === id)?.ductOnly)
          .join("+") === acoustic.join("+"),
    ) ===
    ASSEMBLIES.indexOf(combo)
  );
});
