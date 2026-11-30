import { useCallback, useEffect, useRef } from "react";
import type { RepairRecord, Room } from "../../../shared/types";
import { listenAt } from "../../rooms";
import { sourceIsAudible } from "../lib/oscillator";
import {
  playbackSecondsFor,
  strikeForCycle,
  toneForSourceWithRepair,
} from "../lib/repairedTone";
export function useAudioEngine(
  room: Room,
  enabled: boolean,
  onSound: (sourceId: string, occluded: boolean) => void,
  repairs?: Record<string, RepairRecord>,
  muted = false,
) {
  const ctx = useRef<AudioContext | null>(null),
    timer = useRef<number | null>(null),
    last = useRef(new Map<string, number>());
  const mutedRef = useRef(muted);
  mutedRef.current = muted;
  const stop = useCallback(() => {
    if (timer.current !== null) clearInterval(timer.current);
    timer.current = null;
  }, []);
  const tick = useCallback(
    (time: number) => {
      if (!ctx.current || !enabled) return;
      for (const s of room.sources) {
        if (s.found || !sourceIsAudible(s, time)) continue;
        const sample = listenAt(room, s, room.listener, room.heading),
          prior = last.current.get(s.id) ?? -10;
        if (!sample.heard || time - prior < s.duration * 0.8) continue;
        // 维修台打开期间，房间实际发声暂停且不计入寻物记录；
        // 不推进 last 时间戳，离开维修台后下一次发声仍会正常出现。
        if (mutedRef.current) continue;
        last.current.set(s.id, time);
        onSound(s.id, sample.occluded);
        const repair = repairs?.[s.id] ?? null,
          seconds = playbackSecondsFor(s, repair),
          c = ctx.current,
          b = c.createBuffer(
            1,
            Math.max(1, Math.floor(seconds * c.sampleRate)),
            c.sampleRate,
          );
        b.getChannelData(0).set(
          toneForSourceWithRepair(
            s,
            repair,
            c.sampleRate,
            strikeForCycle(s, time, repairs),
          ),
        );
        const src = c.createBufferSource(),
          g = c.createGain(),
          p = c.createStereoPanner();
        src.buffer = b;
        g.gain.value = sample.gain;
        p.pan.value = sample.pan;
        src.connect(g).connect(p).connect(c.destination);
        src.start();
        src.onended = () => {
          src.disconnect();
          g.disconnect();
          p.disconnect();
        };
      }
    },
    [enabled, onSound, room, repairs],
  );
  useEffect(() => {
    if (!enabled) {
      stop();
      return;
    }
    ctx.current ??= new AudioContext();
    void ctx.current.resume();
    timer.current = window.setInterval(
      () => tick(performance.now() / 1000),
      70,
    );
    return stop;
  }, [enabled, room, tick, stop]);
  return {
    start: () => {
      ctx.current ??= new AudioContext();
      void ctx.current.resume();
    },
    stop,
  };
}
