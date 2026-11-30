import { useMemo, useRef, useState } from "react";
import type { RepairRecord, SoundSource, StrikeKind } from "../../../shared/types";
import {
  PARTS,
  REQUIRED_PARTIALS,
  SLOT_CAPACITY,
  type Part,
  type PartSlot,
} from "../model/parts";
import {
  assessAssembly,
  compareAssemblies,
  describeDelta,
  type Assessment,
} from "../model/assembly";
import { OTHER_VALID } from "../model/valid";
import { playPartials, slotSummary } from "../lib/sound";

const SLOT_LABEL: Record<PartSlot, string> = {
  weight: "配重座",
  reed: "簧片槽",
  damper: "阻尼槽",
  washer: "衬垫孔",
};

const SLOT_ORDER: PartSlot[] = ["weight", "reed", "damper", "washer"];

function strikeLabel(strike: StrikeKind) {
  return strike === "heavy" ? "重敲" : "轻敲";
}

function PartialTable({ assessment }: { assessment: Assessment }) {
  return (
    <table className="partial-table">
      <thead>
        <tr>
          <th>峰位</th>
          <th>规定</th>
          <th>轻敲</th>
          <th>重敲</th>
          <th>重敲偏差</th>
        </tr>
      </thead>
      <tbody>
        {assessment.partials.map((p) => (
          <tr key={p.index} className={p.uncertain ? "uncertain" : ""}>
            <td>{p.name}</td>
            <td className="mono">{describeDelta(p.required)}</td>
            <td className="mono">{describeDelta(p.light)}</td>
            <td className="mono">{describeDelta(p.heavy)}</td>
            <td className={p.heavyDelta === 0 ? "ok" : "bad"}>
              {describeDelta(p.heavyDelta)}
              {p.uncertain && ` ±${p.tolerance}`}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export function RepairBench({
  source,
  repair,
  benchStrikes,
  onInstall,
  onLeave,
}: {
  source: SoundSource;
  repair: RepairRecord | null;
  benchStrikes: number;
  onInstall: (
    parts: Part[],
    assessment: Assessment,
    strikes: number,
  ) => void;
  onLeave: () => void;
}) {
  const [selected, setSelected] = useState<string[]>(repair?.parts ?? []);
  const [strikes, setStrikes] = useState(0);
  const [lastStrike, setLastStrike] = useState<StrikeKind | null>(null);
  const [message, setMessage] = useState("");
  const ctxRef = useRef<AudioContext | null>(null);

  const assessment = useMemo(() => assessAssembly(selected), [selected]);
  const selectedParts = assessment.fitted;
  // 以已确认或当前装法为左，自动找出能对上的对照装法，供分辨第二峰与尾音。
  const duel = useMemo(() => {
    const left = repair?.parts?.length ? repair.parts : selected;
    if (!left || left.length === 0) return null;
    const twins = OTHER_VALID.filter(
      (candidate, i) =>
        OTHER_VALID.findIndex((other) => other.join("+") === candidate.join("+")) === i &&
        !candidate.every((id) => left.includes(id)),
    );
    if (twins.length === 0) return null;
    const comparison = compareAssemblies([...left], twins[0]);
    return {
      left: comparison.left,
      right: comparison.right,
      sameFundamental: comparison.sameFundamental,
      secondPeakGap: comparison.secondPeakGap,
      decayGap: comparison.decayGap,
    };
  }, [repair, selected]);

  function ctx() {
    ctxRef.current ??= new AudioContext();
    void ctxRef.current.resume();
    return ctxRef.current;
  }

  function toggle(part: Part) {
    setMessage("");
    setSelected((previous) =>
      previous.includes(part.id)
        ? previous.filter((id) => id !== part.id)
        : [...previous, part.id],
    );
  }

  function strike(kind: StrikeKind) {
    if (selectedParts.length === 0) {
      setMessage("先装入至少一件零件，再试敲。");
      return;
    }
    const vector = kind === "heavy" ? assessment.partials.map((p) => p.heavy) : assessment.partials.map((p) => p.light);
    playPartials(
      ctx(),
      vector as [number, number, number, number],
      source.pitch,
      assessment.decaySeconds,
      kind,
      1,
    );
    setStrikes((s) => s + 1);
    setLastStrike(kind);
  }

  function audition() {
    // 先轻敲、再重敲，便于比较起音与尾音；两次试敲都只留在维修台。
    const vectorLight = assessment.partials.map((p) => p.light);
    const vectorHeavy = assessment.partials.map((p) => p.heavy);
    const c = ctx();
    playPartials(
      c,
      vectorLight as [number, number, number, number],
      source.pitch,
      assessment.decaySeconds,
      "light",
      0.9,
    );
    window.setTimeout(() => {
      playPartials(
        c,
        vectorHeavy as [number, number, number, number],
        source.pitch,
        assessment.decaySeconds,
        "heavy",
        0.9,
      );
    }, Math.round(assessment.decaySeconds * 1000) + 120);
    setStrikes((s) => s + 2);
    setLastStrike("heavy");
    setMessage("已依次试放轻敲与重敲；维修台试敲不计入寻物记录。");
  }

  function confirm() {
    if (selectedParts.length === 0) {
      setMessage("空装法无法确认。");
      return;
    }
    if (!assessment.fitOk) {
      setMessage("孔位不合：请先按槽位上限移除多余零件。");
      return;
    }
    if (!assessment.stocked) {
      setMessage(`缺件：${assessment.stockIssues.join(" ")}`);
      return;
    }
    onInstall(selectedParts, assessment, strikes);
    setMessage("已确认装配，下一次实际发声将使用此维修结果。");
  }

  const bySlot = SLOT_ORDER.map((slot) => ({
    slot,
    parts: PARTS.filter((p) => p.slot === slot),
  }));

  return (
    <section className="card repair-card">
      <div className="card-heading">
        <div>
          <div className="eyebrow">维修台 / REPAIR BENCH</div>
          <h2>{source.name} · 装配</h2>
        </div>
        <button onClick={onLeave}>离开维修台</button>
      </div>

      <div className="repair-goal">
        <span>规定泛音</span>
        <b className="mono">
          {REQUIRED_PARTIALS.map((v, i) =>
            i === 0 ? "基音" : describeDelta(v),
          ).join(" / ")}
        </b>
        <small>轻敲与重敲须恢复同一组泛音；左/右装的差别在第二峰或尾音。</small>
      </div>

      <div className="slot-summary">
        {SLOT_ORDER.map((slot) => {
          const state = assessment.slots.find((s) => s.slot === slot)!;
          return (
            <span key={slot} className={state.ok ? "" : "bad"}>
              {SLOT_LABEL[slot]}{" "}
              <b className="mono">
                {state.fitted}/{SLOT_CAPACITY[slot]}
              </b>
            </span>
          );
        })}
      </div>

      <div className="part-groups">
        {bySlot.map(({ slot, parts }) => (
          <div className="part-group" key={slot}>
            <div className="eyebrow">{SLOT_LABEL[slot]}</div>
            {parts.map((part) => {
              const active = selected.includes(part.id);
              const outOfStock = part.stock < 1;
              return (
                <button
                  key={part.id}
                  className={[
                    "part-chip",
                    active ? "active" : "",
                    outOfStock ? "out" : "",
                    part.confidence === "estimated" ? "uncertain" : "",
                  ]
                    .filter(Boolean)
                    .join(" ")}
                  onClick={() => toggle(part)}
                  disabled={outOfStock}
                >
                  <b>{part.name}</b>
                  <small>{part.note}</small>
                  <span className="mono">
                    库存 {part.stock}
                    {part.confidence === "estimated" ? " · 估算" : ""}
                  </span>
                </button>
              );
            })}
          </div>
        ))}
      </div>

      <div className="bench-readout">
        <div className="bench-actions">
          <button onClick={() => strike("light")}>◐ 轻敲试听</button>
          <button onClick={() => strike("heavy")}>● 重敲试听</button>
          <button className="primary-action" onClick={audition}>
            ♫ 比较起音与尾音
          </button>
        </div>
        <div className="bench-stats">
          <span>
            尾音{" "}
            <b className="mono">
              {selectedParts.length === 0 ? "—" : `${assessment.decaySeconds.toFixed(1)}s`}
            </b>
          </span>
          <span>
            试敲 <b className="mono">{benchStrikes + strikes}</b>
          </span>
          <span>
            上次 <b>{lastStrike ? strikeLabel(lastStrike) : "—"}</b>
          </span>
        </div>
      </div>

      <PartialTable assessment={assessment} />

      {duel && (
        <div className="bench-duel">
          <div className="eyebrow">装法对比 / 主音相同，看第二峰与尾音</div>
          <div className="duel-grid">
            {[duel.left, duel.right].map((side, i) => (
              <div key={i} className="duel-side">
                <b>{side.fitted.map((part) => part.name).join(" + ") || "—"}</b>
                <span className="mono">
                  重敲 P2 {describeDelta(side.partials[1].heavy)} · 尾音{" "}
                  {side.decaySeconds.toFixed(1)}s
                </span>
              </div>
            ))}
          </div>
          <p className="caption">
            {duel.sameFundamental
              ? `主音相同；重敲第二峰相差 ${describeDelta(duel.secondPeakGap)} 音分，尾音相差 ${Math.abs(duel.decayGap).toFixed(1)}s。`
              : "主音也不同，可直接排除。"}
          </p>
        </div>
      )}

      <div className="bench-flags">
        {assessment.issues.map((issue) => (
          <p key={`${issue.partId}-${issue.kind}`} className="flag bad">
            ✕ {issue.detail}
          </p>
        ))}
        {assessment.stockIssues.map((issue) => (
          <p key={issue} className="flag bad">
            ✕ 缺件 · {issue}
          </p>
        ))}
        {selectedParts.some((p) => p.ductOnly) && (
          <p className="flag">
            该衬垫孔位相合，但不属于共振回路，对两组泛音均无影响。
          </p>
        )}
        {assessment.uncertainParts.map((p) => (
          <p key={p.id} className="flag uncertain">
            ? {p.name} 为估算值，实测第二峰允许 ±{p.tolerance} 音分偏差。
          </p>
        ))}
        {assessment.exact && (
          <p className="flag ok">✓ 轻敲与重敲均命中全部规定泛音。</p>
        )}
      </div>

      {repair && (
        <div className="installed-readout">
          <div className="eyebrow">当前已确认装配</div>
          <b>{repair.parts.map((id) => PARTS.find((p) => p.id === id)?.name ?? id).join(" + ")}</b>
          <small className="mono">
            {slotSummary(selectedParts) || "—"} · 尾音 {repair.decaySeconds.toFixed(1)}s
          </small>
        </div>
      )}

      <div className="bench-footer">
        <button
          className="primary-action"
          onClick={confirm}
          disabled={!assessment.fitOk || !assessment.stocked || selectedParts.length === 0}
        >
          确认装配
        </button>
        <span className="caption">
          试敲与试听只用于比较，不计入寻物记录；确认后，下一次实际发声使用本装配。
        </span>
      </div>
      {message && (
        <p className="bench-message" role="status">
          {message}
        </p>
      )}
    </section>
  );
}
