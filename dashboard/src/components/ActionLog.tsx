import type { Verdict } from "../types";

interface CompletedScenario {
  id: number;
  action: string;
  verdict: Verdict;
}

interface ActionLogProps {
  completedScenarios: CompletedScenario[];
}

export default function ActionLog({ completedScenarios }: ActionLogProps) {
  if (completedScenarios.length === 0) return null;

  return (
    <div className="card shrink-0">
      <p className="text-[9px] font-semibold text-slate-500 uppercase tracking-widest mb-1.5 font-mono">
        Action Log
      </p>
      <div className="space-y-1">
        {completedScenarios.map((s) => (
          <div
            key={s.id}
            className="flex items-center gap-3 py-1 px-2 rounded-lg bg-surface/50 border border-surface-border/50"
          >
            <span className="text-[9px] text-slate-600 font-mono w-14 shrink-0">
              {String(s.id).padStart(2, "0")}:{String(s.verdict.score).padStart(2, "0")}:
              {s.verdict.approved ? "01" : "00"}
            </span>
            <span className="text-[11px] text-slate-300 font-mono flex-1 truncate">
              {s.action}
            </span>
            <span className="text-[11px] text-slate-400 font-mono w-14 text-right">
              Score {s.verdict.score}
            </span>
            <span
              className={
                s.verdict.approved ? "pill-approved" : "pill-blocked"
              }
            >
              {s.verdict.approved ? "APPROVED" : "BLOCKED"}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
