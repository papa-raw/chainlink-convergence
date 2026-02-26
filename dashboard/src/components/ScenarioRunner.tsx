import { useEffect, useRef, useState } from "react";
import type { EvaluationState } from "../types";

interface ScenarioRunnerProps {
  currentIndex: number;
  total: number;
  evalState: EvaluationState;
  onPrev: () => void;
  onNext: () => void;
  onSubmit: () => void;
}

export default function ScenarioRunner({
  currentIndex,
  total,
  evalState,
  onPrev,
  onNext,
  onSubmit,
}: ScenarioRunnerProps) {
  const [autoAdvance, setAutoAdvance] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout>>(null);

  // Auto-advance: after a scene completes, wait 8s then advance
  useEffect(() => {
    if (autoAdvance && evalState === "complete") {
      timerRef.current = setTimeout(() => {
        if (currentIndex < total - 1) {
          onNext();
        } else {
          setAutoAdvance(false);
        }
      }, 8000);
      return () => { if (timerRef.current) clearTimeout(timerRef.current); };
    }
  }, [autoAdvance, evalState, currentIndex, total, onNext]);

  // Auto-advance: auto-submit when entering a new scene
  useEffect(() => {
    if (autoAdvance && evalState === "idle") {
      const t = setTimeout(onSubmit, 500);
      return () => clearTimeout(t);
    }
  }, [autoAdvance, evalState, onSubmit]);

  return (
    <div className="flex items-center justify-between shrink-0">
      <div className="flex items-center gap-2">
        <button
          onClick={onPrev}
          disabled={currentIndex === 0 || evalState !== "idle"}
          className="px-2.5 py-1 text-[11px] font-mono text-slate-400 border border-surface-border rounded-lg hover:bg-surface-card disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
        >
          ◀ Prev
        </button>
        <span className="text-[11px] text-slate-500 font-mono">
          Scene {currentIndex + 1}/{total}
        </span>
        <button
          onClick={onNext}
          disabled={currentIndex === total - 1 || evalState !== "complete"}
          className="px-2.5 py-1 text-[11px] font-mono text-slate-400 border border-surface-border rounded-lg hover:bg-surface-card disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
        >
          Next ▶
        </button>
      </div>

      <div className="flex items-center gap-2">
        <button
          onClick={() => setAutoAdvance(!autoAdvance)}
          className={`px-2.5 py-1 text-[11px] font-mono rounded-lg border transition-colors ${
            autoAdvance
              ? "bg-chainlink/20 text-chainlink border-chainlink/40"
              : "text-slate-400 border-surface-border hover:bg-surface-card"
          }`}
        >
          {autoAdvance ? "⏸ Stop" : "▶ Auto (8s)"}
        </button>

        <button
          onClick={onSubmit}
          disabled={evalState !== "idle"}
          className="px-3 py-1 text-[11px] font-mono font-semibold text-white bg-chainlink rounded-lg hover:bg-chainlink/80 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
        >
          Submit Action
        </button>
      </div>
    </div>
  );
}
