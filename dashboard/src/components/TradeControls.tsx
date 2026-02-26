import { useEffect, useRef, useState } from "react";
import type { EvaluationState } from "../types";

interface TradeControlsProps {
  tradeNumber: number;
  evalState: EvaluationState;
  onGenerate: () => void;
  onSubmit: () => void;
  onNewTrade: () => void;
}

export default function TradeControls({
  tradeNumber,
  evalState,
  onGenerate,
  onSubmit,
  onNewTrade,
}: TradeControlsProps) {
  const [autoMode, setAutoMode] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout>>(null);

  // Auto mode: trigger actions based on state transitions
  useEffect(() => {
    if (!autoMode) return;

    if (evalState === "idle") {
      timerRef.current = setTimeout(onGenerate, 500);
    } else if (evalState === "proposed") {
      timerRef.current = setTimeout(onSubmit, 3000);
    } else if (evalState === "complete") {
      timerRef.current = setTimeout(onNewTrade, 5000);
    }

    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [autoMode, evalState, onGenerate, onSubmit, onNewTrade]);

  const spinner = (
    <span className="inline-block w-3 h-3 border border-slate-500 border-t-transparent rounded-full animate-spin" />
  );

  return (
    <div className="flex items-center justify-between shrink-0">
      <span className="text-[11px] text-slate-500 font-mono">
        Trade #{tradeNumber}
      </span>

      <div className="flex items-center gap-2">
        <button
          onClick={() => setAutoMode(!autoMode)}
          className={`px-2.5 py-1 text-[11px] font-mono rounded-lg border transition-colors ${
            autoMode
              ? "bg-chainlink/20 text-chainlink border-chainlink/40"
              : "text-slate-400 border-surface-border hover:bg-surface-card"
          }`}
        >
          {autoMode ? "Stop Auto" : "Auto"}
        </button>

        {evalState === "idle" && (
          <button
            onClick={onGenerate}
            className="px-3 py-1 text-[11px] font-mono font-semibold text-white bg-chainlink rounded-lg hover:bg-chainlink/80 transition-colors"
          >
            Generate Trade
          </button>
        )}

        {evalState === "scanning" && (
          <span className="flex items-center gap-1.5 px-3 py-1 text-[11px] font-mono text-slate-400">
            {spinner} Scanning market...
          </span>
        )}

        {evalState === "reasoning" && (
          <span className="flex items-center gap-1.5 px-3 py-1 text-[11px] font-mono text-slate-400">
            {spinner} Tidus evaluating...
          </span>
        )}

        {evalState === "proposed" && (
          <button
            onClick={onSubmit}
            className="px-3 py-1 text-[11px] font-mono font-semibold text-white bg-chainlink rounded-lg hover:bg-chainlink/80 transition-colors"
          >
            Submit to DON
          </button>
        )}

        {evalState === "evaluating" && (
          <span className="flex items-center gap-1.5 px-3 py-1 text-[11px] font-mono text-slate-400">
            {spinner} DON evaluating...
          </span>
        )}

        {evalState === "complete" && (
          <button
            onClick={onNewTrade}
            className="px-3 py-1 text-[11px] font-mono font-semibold text-white bg-chainlink rounded-lg hover:bg-chainlink/80 transition-colors"
          >
            New Trade
          </button>
        )}
      </div>
    </div>
  );
}
