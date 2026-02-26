import type { TradeProposal, PipelineStep, Verdict } from "../types";
import ScoreGauge from "./ScoreGauge";

interface SentinelPanelProps {
  proposal: TradeProposal | null;
  step: PipelineStep;
  verdict: Verdict | null;
}

const ETHERSCAN_BASE = "https://sepolia.etherscan.io/tx/";

function TxRow({ label, txHash }: { label: string; txHash?: string }) {
  if (!txHash) return null;
  const truncated = `${txHash.slice(0, 8)}...${txHash.slice(-6)}`;
  return (
    <div className="flex items-center justify-between py-0.5">
      <span className="text-[10px] text-slate-500 font-mono">{label}</span>
      <a
        href={`${ETHERSCAN_BASE}${txHash}`}
        target="_blank"
        rel="noopener noreferrer"
        className="text-[10px] text-chainlink font-mono hover:text-chainlink/80 transition-colors flex items-center gap-1"
      >
        {truncated}
        <span className="text-[8px]">↗</span>
      </a>
    </div>
  );
}

export default function SentinelPanel({
  step,
  verdict,
}: SentinelPanelProps) {
  // Show scores once we've reached node evaluation or beyond
  const showScores =
    step === "node-1" ||
    step === "node-2" ||
    step === "node-3" ||
    step === "consensus" ||
    step === "evm-write" ||
    step === "settle" ||
    step === "complete";

  const showVerdict = step === "complete" && verdict !== null;

  // All 3 nodes report the same score (identical consensus)
  const nodeScores: [number, number, number] = verdict
    ? [verdict.score, verdict.score, verdict.score]
    : [0, 0, 0];

  const hasOnchainTxs =
    verdict?.proposeTxHash || verdict?.verdictTxHash || verdict?.executeTxHash;

  return (
    <div className="flex flex-col gap-2 h-full overflow-y-auto overflow-x-hidden">
      {/* Header */}
      <div className="flex items-center gap-2 shrink-0">
        <div className="w-1.5 h-1.5 rounded-full bg-chainlink animate-pulse" />
        <h2 className="text-xs font-semibold text-slate-400 uppercase tracking-wider font-mono">
          Sentinel DON
        </h2>
      </div>

      {/* DON Node Scores */}
      <div className="card shrink-0">
        <p className="text-[9px] font-semibold text-slate-500 uppercase tracking-widest mb-2 font-mono">
          DON Node Scores
        </p>
        <div className="grid grid-cols-3 gap-2">
          {nodeScores.map((score, i) => {
            const nodeVisible =
              showScores &&
              (step === "consensus" ||
                step === "evm-write" ||
                step === "settle" ||
                step === "complete" ||
                (step === "node-1" && i === 0) ||
                (step === "node-2" && i <= 1) ||
                (step === "node-3" && i <= 2));

            return (
              <div
                key={i}
                className={`rounded-lg border px-2 py-1.5 text-center transition-all duration-500 ${
                  nodeVisible
                    ? "border-surface-border bg-surface"
                    : "border-surface-border/30 bg-surface/30"
                }`}
              >
                <p className="text-[9px] text-slate-500 font-mono">
                  Node {i + 1}
                </p>
                <p
                  className={`text-lg font-mono font-semibold transition-all duration-700 ${
                    nodeVisible ? "text-slate-100" : "text-slate-700"
                  }`}
                >
                  {nodeVisible && verdict ? score : "—"}
                </p>
              </div>
            );
          })}
        </div>
      </div>

      {/* Consensus Score Gauge */}
      <div className="card flex flex-col items-center shrink-0">
        <p className="text-[9px] font-semibold text-slate-500 uppercase tracking-widest mb-1 font-mono self-start">
          Consensus Score
        </p>
        {verdict && (step === "consensus" || step === "evm-write" || step === "settle" || step === "complete") ? (
          <ScoreGauge score={verdict.score} size={120} />
        ) : (
          <div className="h-[70px] flex items-center justify-center">
            <p className="text-slate-600 font-mono text-xs">
              Awaiting evaluation...
            </p>
          </div>
        )}
      </div>

      {/* Verdict */}
      {showVerdict && verdict && (
        <div
          className={`card border-2 transition-all duration-500 shrink-0 ${
            verdict.approved
              ? "border-verdict-approved/40"
              : "border-verdict-blocked/40"
          }`}
        >
          <div className="flex items-center justify-between mb-1.5">
            <p className="text-[9px] font-semibold text-slate-500 uppercase tracking-widest font-mono">
              Verdict
            </p>
            <span
              className={
                verdict.approved ? "pill-approved" : "pill-blocked"
              }
            >
              {verdict.approved ? "APPROVED" : "BLOCKED"}
            </span>
          </div>

          <p className="text-[11px] text-slate-400 font-mono mb-1">
            Risk:{" "}
            <span
              className={`font-semibold ${
                verdict.risk === "LOW"
                  ? "text-verdict-approved"
                  : verdict.risk === "CRITICAL"
                    ? "text-verdict-blocked"
                    : "text-verdict-evaluating"
              }`}
            >
              {verdict.risk}
            </span>
          </p>

          <div className="space-y-0.5">
            {verdict.factors.map((factor, i) => (
              <p key={i} className="text-[11px] text-slate-400 leading-snug">
                <span className="text-slate-600 mr-1">•</span>
                {factor}
              </p>
            ))}
          </div>

          <div className="mt-2 pt-2 border-t border-surface-border">
            <p className="text-[9px] text-slate-600 font-mono">
              tx: {verdict.txHash}
            </p>
          </div>
        </div>
      )}

      {/* Onchain Transactions — Etherscan links */}
      {showVerdict && hasOnchainTxs && (
        <div className="card shrink-0">
          <p className="text-[9px] font-semibold text-slate-500 uppercase tracking-widest mb-1.5 font-mono">
            Onchain Transactions
          </p>
          <div className="space-y-0.5">
            <TxRow label="proposeTrade" txHash={verdict?.proposeTxHash} />
            <TxRow label="reportVerdict" txHash={verdict?.verdictTxHash} />
            <TxRow label="executeTrade" txHash={verdict?.executeTxHash} />
          </div>
        </div>
      )}
    </div>
  );
}
