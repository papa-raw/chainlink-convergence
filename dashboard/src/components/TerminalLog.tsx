import { useEffect, useRef } from "react";

interface TerminalLogProps {
  lines: string[];
}

const ETHERSCAN_BASE = "https://sepolia.etherscan.io/tx/";
const TX_REGEX = /(0x[a-fA-F0-9]{40,66})/g;

function renderLine(line: string) {
  // Split on tx hashes, render them as clickable Etherscan links
  const parts = line.split(TX_REGEX);
  if (parts.length === 1) return line;

  return parts.map((part, i) => {
    if (TX_REGEX.test(part) && part.length >= 42) {
      TX_REGEX.lastIndex = 0; // reset regex state
      return (
        <a
          key={i}
          href={`${ETHERSCAN_BASE}${part}`}
          target="_blank"
          rel="noopener noreferrer"
          className="underline decoration-dotted underline-offset-2 hover:text-white transition-colors"
        >
          {part.slice(0, 10)}...{part.slice(-6)}
          <span className="text-[8px] ml-0.5 no-underline">↗</span>
        </a>
      );
    }
    return part;
  });
}

function lineColor(line: string): string {
  if (line.includes("ERROR") || line.includes("failed"))
    return "text-verdict-blocked";
  if (line.includes("[Onchain]")) return "text-cyan-400";
  if (line.includes("Score:")) return "text-verdict-evaluating";
  if (
    line.includes("APPROVED") ||
    line.includes("succeeded") ||
    line.includes("confirmed") ||
    line.includes("atomic swap")
  )
    return "text-verdict-approved";
  if (line.includes("BLOCKED")) return "text-verdict-blocked";
  if (line.includes("━")) return "text-chainlink";
  return "text-slate-400";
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
              className={`text-[10px] font-mono leading-snug ${lineColor(line)}`}
            >
              {renderLine(line)}
            </p>
          ))
        )}
        <div ref={bottomRef} />
      </div>
    </div>
  );
}
