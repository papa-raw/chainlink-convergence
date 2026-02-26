import type { ScenarioInput, EvaluationState, Verdict } from "../types";
import DialogueBox from "./DialogueBox";

interface AgentPanelProps {
  scenario: ScenarioInput;
  evalState: EvaluationState;
  verdict: Verdict | null;
}

const TIDUS_ART_URL =
  "https://static.courtyard.io/graded-cards-scans/PSA%2054253980/slab_front.jpg";

export default function AgentPanel({ scenario, evalState, verdict }: AgentPanelProps) {
  const statusLabel =
    evalState === "idle"
      ? "STANDBY"
      : evalState === "proposing"
        ? "PROPOSING TRADE..."
        : evalState === "evaluating"
          ? "AWAITING VERDICT..."
          : verdict?.approved
            ? "TRADE APPROVED"
            : "TRADE BLOCKED";

  const statusColor =
    evalState === "complete"
      ? verdict?.approved
        ? "text-verdict-approved"
        : "text-verdict-blocked"
      : "text-verdict-evaluating";

  // For scenarios 2 & 3, the counterparty is unknown/suspicious
  const isVerifiedCounterparty = scenario.id === 1;

  return (
    <div className="flex flex-col gap-2 h-full overflow-y-auto overflow-x-hidden">
      {/* Header */}
      <div className="flex items-center gap-2 shrink-0">
        <div className="w-1.5 h-1.5 rounded-full bg-chainlink animate-pulse" />
        <h2 className="text-xs font-semibold text-slate-400 uppercase tracking-wider font-mono">
          A2A Trade
        </h2>
      </div>

      {/* Two agents with trade arrow */}
      <div className="card shrink-0">
        <div className="flex items-center gap-3">
          {/* Tidus (proposer) */}
          <div className="flex items-center gap-2 flex-1 min-w-0">
            <img
              src={TIDUS_ART_URL}
              alt="Tidus — Gyarados PSA 10"
              className="w-14 h-auto rounded-lg border border-surface-border object-cover shrink-0"
            />
            <div className="min-w-0">
              <p className="text-xs font-semibold text-slate-100 leading-tight">Tidus</p>
              <p className="text-[9px] text-slate-500 font-mono">Conservation Fund</p>
              <p className="text-[9px] text-slate-600 font-mono truncate">
                0x107b...3e91
              </p>
            </div>
          </div>

          {/* Trade arrow */}
          <div className="flex flex-col items-center gap-0.5 shrink-0 px-1">
            <svg width="28" height="28" viewBox="0 0 28 28" fill="none">
              {/* Right arrow (TIDUS →) */}
              <path d="M6 11h12M14 7l4 4-4 4" stroke="#375BD2" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
              {/* Left arrow (← CORAL) */}
              <path d="M22 17H10M14 13l-4 4 4 4" stroke="#06b6d4" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            <p className="text-[7px] text-slate-600 font-mono">SWAP</p>
          </div>

          {/* Coral (counterparty) */}
          <div className="flex items-center gap-2 flex-1 min-w-0">
            <div className={`w-14 h-14 rounded-lg border flex items-center justify-center shrink-0 ${
              isVerifiedCounterparty
                ? "border-cyan-500/30 bg-cyan-950/40"
                : "border-red-500/30 bg-red-950/30"
            }`}>
              <span className={`text-lg font-bold font-mono ${
                isVerifiedCounterparty ? "text-cyan-400" : "text-red-400"
              }`}>
                {isVerifiedCounterparty ? "C" : "?"}
              </span>
            </div>
            <div className="min-w-0">
              <p className="text-xs font-semibold text-slate-100 leading-tight">
                {isVerifiedCounterparty ? "Coral" : "Unknown"}
              </p>
              <p className="text-[9px] text-slate-500 font-mono">
                {isVerifiedCounterparty ? "Reef Monitor" : "Unverified Agent"}
              </p>
              <p className={`text-[9px] font-mono truncate ${
                isVerifiedCounterparty ? "text-slate-600" : "text-red-500/60"
              }`}>
                {isVerifiedCounterparty ? "0x140D...3C6" : "0x0bad...dead"}
              </p>
            </div>
          </div>
        </div>

        {/* Status */}
        <div className="mt-2 pt-1.5 border-t border-surface-border">
          <p className={`text-[10px] font-mono font-semibold ${statusColor}`}>
            {statusLabel}
          </p>
        </div>
      </div>

      {/* Proposed action */}
      <div className="card shrink-0">
        <p className="text-[9px] font-semibold text-slate-500 uppercase tracking-widest mb-1 font-mono">
          Proposed Trade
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
