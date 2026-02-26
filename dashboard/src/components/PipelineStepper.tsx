import type { PipelineStep } from "../types";

interface PipelineStepperProps {
  step: PipelineStep;
}

const STEPS: { key: PipelineStep; label: string }[] = [
  { key: "propose-trade", label: "Propose" },
  { key: "http-trigger", label: "HTTP Trigger" },
  { key: "llm-query", label: "LLM Query" },
  { key: "node-1", label: "Node 1" },
  { key: "node-2", label: "Node 2" },
  { key: "node-3", label: "Node 3" },
  { key: "consensus", label: "Consensus" },
  { key: "evm-write", label: "EVM Write" },
  { key: "settle", label: "Settle" },
];

const STEP_ORDER = STEPS.map((s) => s.key);

function getStepState(
  stepKey: PipelineStep,
  current: PipelineStep
): "pending" | "active" | "done" {
  if (current === "idle") return "pending";
  if (current === "complete") return "done";
  const currentIdx = STEP_ORDER.indexOf(current);
  const stepIdx = STEP_ORDER.indexOf(stepKey);
  if (stepIdx < currentIdx) return "done";
  if (stepIdx === currentIdx) return "active";
  return "pending";
}

export default function PipelineStepper({ step }: PipelineStepperProps) {
  return (
    <div className="card !py-1.5 !px-3 shrink-0">
      <div className="flex items-center gap-1">
        {STEPS.map((s, i) => {
          const state = getStepState(s.key, step);
          return (
            <div key={s.key} className="flex items-center flex-1 min-w-0">
              <div className="flex flex-col items-center flex-1">
                <div
                  className={`w-5 h-5 rounded-full flex items-center justify-center text-[8px] font-mono font-bold transition-all duration-300 ${
                    state === "done"
                      ? "bg-chainlink/30 text-chainlink border border-chainlink/50"
                      : state === "active"
                        ? "bg-chainlink text-white animate-pulse-slow"
                        : "bg-surface-border/30 text-slate-600 border border-surface-border/50"
                  }`}
                >
                  {state === "done" ? "✓" : i + 1}
                </div>
                <p
                  className={`text-[7px] font-mono mt-0.5 text-center leading-tight transition-colors duration-300 ${
                    state === "done"
                      ? "text-chainlink"
                      : state === "active"
                        ? "text-slate-200"
                        : "text-slate-600"
                  }`}
                >
                  {s.label}
                </p>
              </div>
              {i < STEPS.length - 1 && (
                <div
                  className={`h-px flex-shrink-0 w-3 mb-2.5 transition-colors duration-300 ${
                    getStepState(STEPS[i + 1].key, step) !== "pending"
                      ? "bg-chainlink/50"
                      : "bg-surface-border/30"
                  }`}
                />
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
