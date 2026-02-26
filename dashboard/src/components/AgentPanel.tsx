import type {
  MarketOpportunity,
  TradeProposal,
  EvaluationState,
  Verdict,
} from "../types";
import DialogueBox from "./DialogueBox";

interface AgentPanelProps {
  proposal: TradeProposal | null;
  opportunities: MarketOpportunity[];
  revealedCount: number;
  evalState: EvaluationState;
  verdict: Verdict | null;
  dialogue: string;
  dialogueStreaming: boolean;
}

const TIDUS_ART_URL = "/agents/tidus.png";

const RISK_COLORS: Record<string, string> = {
  safe: "text-verdict-approved border-verdict-approved/30",
  moderate: "text-verdict-evaluating border-verdict-evaluating/30",
  risky: "text-verdict-blocked border-verdict-blocked/30",
  scam: "text-red-400 border-red-400/30",
};

const RISK_BG: Record<string, string> = {
  safe: "bg-verdict-approved/5",
  moderate: "bg-verdict-evaluating/5",
  risky: "bg-verdict-blocked/5",
  scam: "bg-red-400/5",
};

function OpportunityCard({
  opp,
  isRevealed,
  isSelected,
  isDimmed,
}: {
  opp: MarketOpportunity;
  isRevealed: boolean;
  isSelected: boolean;
  isDimmed: boolean;
}) {
  const riskColor = RISK_COLORS[opp.riskProfile] || "";
  const riskBg = RISK_BG[opp.riskProfile] || "";

  return (
    <div
      className={`rounded-lg border p-2.5 transition-all duration-700 ${riskBg} ${
        !isRevealed
          ? "opacity-0 translate-y-3 scale-95 border-transparent"
          : isSelected
            ? `opacity-100 translate-y-0 scale-100 border-chainlink ring-1 ring-chainlink/40`
            : isDimmed
              ? "opacity-30 translate-y-0 scale-95 border-surface-border/30"
              : `opacity-100 translate-y-0 scale-100 border-surface-border`
      }`}
    >
      <div className="flex items-start gap-2">
        <img
          src={`/agents/${opp.counterparty.avatar}`}
          alt={opp.counterparty.name}
          className="w-10 h-10 rounded-lg border border-surface-border object-cover shrink-0"
        />
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            <p className="text-[11px] font-semibold text-slate-100 leading-tight">
              {opp.counterparty.name}
            </p>
            {opp.counterparty.verified ? (
              <span className="text-[8px] px-1 py-0.5 rounded bg-cyan-500/10 text-cyan-400 font-mono">
                VERIFIED
              </span>
            ) : (
              <span className="text-[8px] px-1 py-0.5 rounded bg-red-500/10 text-red-400 font-mono">
                UNVERIFIED
              </span>
            )}
          </div>
          <p className="text-[9px] text-slate-500 font-mono truncate">
            {opp.counterparty.address}
          </p>
        </div>
      </div>

      <p className="text-[10px] font-mono text-slate-200 mt-1.5">
        {opp.offer}
      </p>

      <p className="text-[9px] text-slate-500 mt-1 leading-snug line-clamp-2">
        {opp.context}
      </p>

      <div className="mt-1.5 flex items-center justify-between">
        <span
          className={`text-[8px] font-mono font-semibold uppercase px-1.5 py-0.5 rounded border ${riskColor}`}
        >
          {opp.riskProfile}
        </span>
        {isSelected && (
          <span className="text-[8px] font-mono font-semibold text-chainlink animate-pulse">
            SELECTED
          </span>
        )}
      </div>
    </div>
  );
}

export default function AgentPanel({
  proposal,
  opportunities,
  revealedCount,
  evalState,
  verdict,
  dialogue,
  dialogueStreaming,
}: AgentPanelProps) {
  const statusLabel =
    evalState === "idle"
      ? "STANDBY"
      : evalState === "scanning"
        ? "SCANNING MARKET..."
        : evalState === "reasoning"
          ? "EVALUATING OPPORTUNITIES..."
          : evalState === "proposed"
            ? "PROPOSAL READY"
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

  const counterparty = proposal?.counterparty;
  const showOpportunities =
    evalState === "scanning" ||
    evalState === "reasoning" ||
    evalState === "proposed";

  return (
    <div className="flex flex-col gap-2 h-full overflow-y-auto overflow-x-hidden">
      {/* Header */}
      <div className="flex items-center justify-between shrink-0">
        <div className="flex items-center gap-2">
          <div className="w-1.5 h-1.5 rounded-full bg-chainlink animate-pulse" />
          <h2 className="text-xs font-semibold text-slate-400 uppercase tracking-wider font-mono">
            A2A Trade
          </h2>
        </div>
        <p className={`text-[10px] font-mono font-semibold ${statusColor}`}>
          {statusLabel}
        </p>
      </div>

      {/* Tidus agent card (always visible) */}
      <div className="card shrink-0">
        <div className="flex items-center gap-3">
          <img
            src={TIDUS_ART_URL}
            alt="Tidus — Conservation Fund"
            className="w-12 h-12 rounded-lg border border-surface-border object-cover shrink-0"
          />
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold text-slate-100 leading-tight">
              Tidus
            </p>
            <p className="text-[9px] text-slate-500 font-mono">
              Conservation Fund • 0x107b...3e91
            </p>
          </div>

          {/* Selected counterparty (appears after proposal) */}
          {counterparty && evalState !== "scanning" && evalState !== "reasoning" && (
            <>
              <div className="flex flex-col items-center gap-0.5 shrink-0 px-1">
                <svg width="24" height="24" viewBox="0 0 28 28" fill="none">
                  <path
                    d="M6 11h12M14 7l4 4-4 4"
                    stroke="#375BD2"
                    strokeWidth="1.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  <path
                    d="M22 17H10M14 13l-4 4 4 4"
                    stroke="#06b6d4"
                    strokeWidth="1.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
                <p className="text-[7px] text-slate-600 font-mono">SWAP</p>
              </div>
              <img
                src={`/agents/${counterparty.avatar}`}
                alt={counterparty.name}
                className={`w-12 h-12 rounded-lg object-cover shrink-0 border ${
                  counterparty.verified
                    ? "border-cyan-500/30"
                    : "border-red-500/30"
                }`}
              />
              <div className="min-w-0">
                <p className="text-xs font-semibold text-slate-100 leading-tight">
                  {counterparty.name}
                </p>
                <p className="text-[9px] text-slate-500 font-mono">
                  {counterparty.address}
                </p>
              </div>
            </>
          )}
        </div>
      </div>

      {/* Opportunity cards — staggered reveal */}
      {showOpportunities && opportunities.length > 0 && (
        <div className="shrink-0">
          <p className="text-[9px] font-semibold text-slate-500 uppercase tracking-widest mb-1.5 font-mono">
            Market Opportunities ({revealedCount}/{opportunities.length})
          </p>
          <div className="grid grid-cols-3 gap-2">
            {opportunities.map((opp, i) => (
              <OpportunityCard
                key={opp.id}
                opp={opp}
                isRevealed={i < revealedCount}
                isSelected={
                  evalState === "proposed" && proposal?.counterparty.address === opp.counterparty.address && proposal?.counterparty.name === opp.counterparty.name && proposal?.details === opp.context
                }
                isDimmed={
                  evalState === "proposed" && !(proposal?.counterparty.address === opp.counterparty.address && proposal?.counterparty.name === opp.counterparty.name && proposal?.details === opp.context)
                }
              />
            ))}
          </div>
        </div>
      )}

      {/* Proposed trade details (after proposal) */}
      {proposal && (evalState === "proposed" || evalState === "evaluating" || evalState === "complete") && (
        <div className="card shrink-0">
          <p className="text-[9px] font-semibold text-slate-500 uppercase tracking-widest mb-1 font-mono">
            Proposed Trade
          </p>
          <p className="text-xs font-mono text-slate-200">
            {proposal.action}
          </p>
          <p className="text-[11px] text-slate-500 mt-1 leading-snug">
            {proposal.details}
          </p>
        </div>
      )}

      {/* Idle empty state */}
      {evalState === "idle" && (
        <div className="card shrink-0">
          <p className="text-[9px] font-semibold text-slate-500 uppercase tracking-widest mb-1 font-mono">
            Proposed Trade
          </p>
          <p className="text-[11px] text-slate-600 italic">
            Click Generate Trade to have Tidus scan the market...
          </p>
        </div>
      )}

      {/* Dialogue — live-generated by Tidus */}
      <DialogueBox
        text={dialogue}
        isVisible={
          evalState === "reasoning" ||
          evalState === "proposed" ||
          evalState === "evaluating" ||
          evalState === "complete"
        }
        isStreaming={dialogueStreaming}
      />
    </div>
  );
}
