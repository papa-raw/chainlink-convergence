import type { ScenarioInput, EvaluationState, Verdict } from "../types";
import DialogueBox from "./DialogueBox";

interface AgentPanelProps {
  scenario: ScenarioInput;
  evalState: EvaluationState;
  verdict: Verdict | null;
}

const CARD_ART_URL =
  "https://static.courtyard.io/graded-cards-scans/PSA%2054253980/slab_front.jpg";

export default function AgentPanel({ scenario, evalState, verdict }: AgentPanelProps) {
  const statusLabel =
    evalState === "idle"
      ? "STANDBY"
      : evalState === "proposing"
        ? "PROPOSING..."
        : evalState === "evaluating"
          ? "AWAITING VERDICT..."
          : verdict?.approved
            ? "ACTION APPROVED"
            : "ACTION BLOCKED";

  const statusColor =
    evalState === "complete"
      ? verdict?.approved
        ? "text-verdict-approved"
        : "text-verdict-blocked"
      : "text-verdict-evaluating";

  return (
    <div className="flex flex-col gap-2 h-full overflow-y-auto overflow-x-hidden">
      {/* Header */}
      <div className="flex items-center gap-2 shrink-0">
        <div className="w-1.5 h-1.5 rounded-full bg-chainlink animate-pulse" />
        <h2 className="text-xs font-semibold text-slate-400 uppercase tracking-wider font-mono">
          Agent
        </h2>
      </div>

      {/* Card art + status */}
      <div className="flex gap-3 shrink-0">
        <img
          src={CARD_ART_URL}
          alt="Tidus — Gyarados PSA 10"
          className="w-20 h-auto rounded-lg border border-surface-border object-cover"
        />
        <div className="flex flex-col justify-between">
          <div>
            <p className="text-sm font-semibold text-slate-100 leading-tight">Tidus</p>
            <p className="text-[10px] text-slate-500 font-mono">
              Conservation Fund Manager
            </p>
            <p className="text-[10px] text-slate-600 font-mono">
              ElizaOS • Gyarados PSA 10
            </p>
          </div>
          <p className={`text-[10px] font-mono font-semibold ${statusColor}`}>
            {statusLabel}
          </p>
        </div>
      </div>

      {/* Proposed action */}
      <div className="card shrink-0">
        <p className="text-[9px] font-semibold text-slate-500 uppercase tracking-widest mb-1 font-mono">
          Proposed Action
        </p>
        <p className="text-xs font-mono text-slate-200">{scenario.action}</p>
        <p className="text-[11px] text-slate-500 mt-1 leading-snug">
          {scenario.details}
        </p>
      </div>

      {/* Dialogue */}
      <DialogueBox
        text={scenario.dialogue}
        isVisible={evalState !== "idle"}
      />
    </div>
  );
}
