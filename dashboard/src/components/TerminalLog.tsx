import { useEffect, useRef } from "react";

interface TerminalLogProps {
  lines: string[];
}

export default function TerminalLog({ lines }: TerminalLogProps) {
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [lines.length]);

  return (
    <div className="card !p-0 overflow-hidden shrink-0">
      <div className="flex items-center gap-2 px-2.5 py-1 border-b border-surface-border bg-surface-card">
        <div className="flex gap-1">
          <div className="w-1.5 h-1.5 rounded-full bg-red-500/60" />
          <div className="w-1.5 h-1.5 rounded-full bg-yellow-500/60" />
          <div className="w-1.5 h-1.5 rounded-full bg-green-500/60" />
        </div>
        <p className="text-[8px] text-slate-500 font-mono">
          cre workflow simulate — sentinel-staging
        </p>
      </div>
      <div className="h-[80px] overflow-y-auto px-2.5 py-1.5 bg-[#08080c]">
        {lines.length === 0 ? (
          <p className="text-[10px] text-slate-700 font-mono">
            $ cre workflow simulate ./workflow --trigger-index 0 ...
          </p>
        ) : (
          lines.map((line, i) => (
            <p
              key={i}
              className={`text-[10px] font-mono leading-snug ${
                line.includes("ERROR")
                  ? "text-verdict-blocked"
                  : line.includes("[Onchain]")
                    ? "text-cyan-400"
                    : line.includes("Score:")
                      ? "text-verdict-evaluating"
                      : line.includes("APPROVED") || line.includes("succeeded") || line.includes("confirmed")
                        ? "text-verdict-approved"
                        : line.includes("BLOCKED")
                          ? "text-verdict-blocked"
                          : line.includes("━")
                            ? "text-chainlink"
                            : "text-slate-400"
              }`}
            >
              {line}
            </p>
          ))
        )}
        <div ref={bottomRef} />
      </div>
    </div>
  );
}
