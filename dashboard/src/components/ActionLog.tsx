import type { Verdict } from "../types";

interface CompletedTrade {
  tradeNumber: number;
  action: string;
  verdict: Verdict;
}

interface ActionLogProps {
  completedTrades: CompletedTrade[];
}

export default function ActionLog({ completedTrades }: ActionLogProps) {
  if (completedTrades.length === 0) return null;

  return (
    <div className="card shrink-0">
      <p className="text-[9px] font-semibold text-slate-500 uppercase tracking-widest mb-1.5 font-mono">
        Action Log
      </p>
      <div className="space-y-1">
        {completedTrades.map((t) => (
          <div
            key={t.tradeNumber}
            className="flex items-center gap-3 py-1 px-2 rounded-lg bg-surface/50 border border-surface-border/50"
          >
            <span className="text-[9px] text-slate-600 font-mono w-14 shrink-0">
              Trade #{t.tradeNumber}
            </span>
            <span className="text-[11px] text-slate-300 font-mono flex-1 truncate">
              {t.action}
            </span>
            <span className="text-[11px] text-slate-400 font-mono w-14 text-right">
              Score {t.verdict.score}
            </span>
            <span
              className={
                t.verdict.approved ? "pill-approved" : "pill-blocked"
              }
            >
              {t.verdict.approved ? "APPROVED" : "BLOCKED"}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
