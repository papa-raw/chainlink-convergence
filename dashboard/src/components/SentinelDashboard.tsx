import { useState, useCallback, useRef } from "react";
import type {
  EvaluationState,
  MarketOpportunity,
  PipelineStep,
  TradeProposal,
  Verdict,
} from "../types";
import { proposeAction, evaluateAction } from "../api/sentinel";
import AgentPanel from "./AgentPanel";
import SentinelPanel from "./SentinelPanel";
import ActionLog from "./ActionLog";
import TradeControls from "./TradeControls";
import PipelineStepper from "./PipelineStepper";
import TerminalLog from "./TerminalLog";

interface CompletedTrade {
  tradeNumber: number;
  action: string;
  verdict: Verdict;
}

const CARD_REVEAL_MS = 1500; // time between card reveals

export default function SentinelDashboard() {
  const [tradeNumber, setTradeNumber] = useState(1);
  const [proposal, setProposal] = useState<TradeProposal | null>(null);
  const [opportunities, setOpportunities] = useState<MarketOpportunity[]>([]);
  const [revealedCount, setRevealedCount] = useState(0);
  const [evalState, setEvalState] = useState<EvaluationState>("idle");
  const [pipelineStep, setPipelineStep] = useState<PipelineStep>("idle");
  const [logLines, setLogLines] = useState<string[]>([]);
  const [verdict, setVerdict] = useState<Verdict | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [completedTrades, setCompletedTrades] = useState<CompletedTrade[]>([]);
  const [dialogue, setDialogue] = useState("");
  const [dialogueStreaming, setDialogueStreaming] = useState(false);

  const abortRef = useRef<AbortController | null>(null);
  const dialogueBufferRef = useRef("");
  const revealTimerRef = useRef<ReturnType<typeof setTimeout>[]>([]);
  const allRevealedRef = useRef(false);

  // ── Generate: Tidus scans market with staggered card reveal ──

  const handleGenerate = useCallback(() => {
    if (evalState !== "idle") return;

    // Reset
    setLogLines([]);
    setVerdict(null);
    setError(null);
    setDialogue("");
    setDialogueStreaming(false);
    setProposal(null);
    setOpportunities([]);
    setRevealedCount(0);
    dialogueBufferRef.current = "";
    allRevealedRef.current = false;
    revealTimerRef.current.forEach(clearTimeout);
    revealTimerRef.current = [];

    setEvalState("scanning");

    const controller = proposeAction({
      onOpportunities: (items) => {
        setOpportunities(items);

        // Stagger card reveals
        items.forEach((_, i) => {
          const timer = setTimeout(() => {
            setRevealedCount(i + 1);

            // After last card, flush buffered dialogue
            if (i === items.length - 1) {
              allRevealedRef.current = true;
              // Small pause after last card before reasoning starts
              setTimeout(() => {
                if (dialogueBufferRef.current) {
                  setDialogue(dialogueBufferRef.current);
                  setDialogueStreaming(true);
                  dialogueBufferRef.current = "";
                }
                setEvalState("reasoning");
              }, 800);
            }
          }, (i + 1) * CARD_REVEAL_MS);
          revealTimerRef.current.push(timer);
        });
      },
      onDialogue: (chunk) => {
        if (!allRevealedRef.current) {
          // Buffer during scanning phase
          dialogueBufferRef.current += chunk;
        } else {
          setDialogueStreaming(true);
          setDialogue((prev) => prev + chunk);
        }
      },
      onDialogueDone: () => {
        // If still scanning, flush everything when we transition
        if (!allRevealedRef.current) {
          // dialogue-done arrived before cards finished — will flush on reveal
        } else {
          setDialogueStreaming(false);
        }
      },
      onProposal: (p) => {
        setProposal(p);
        setDialogueStreaming(false);
        setEvalState("proposed");
      },
      onLog: (line) => {
        setLogLines((prev) => [...prev, line]);
      },
      onError: (msg) => {
        setError(msg);
        setEvalState("idle");
        setDialogueStreaming(false);
        revealTimerRef.current.forEach(clearTimeout);
      },
    });

    abortRef.current = controller;
  }, [evalState]);

  // ── Submit: DON pipeline (onchain + CRE) ──

  const handleSubmit = useCallback(() => {
    if (evalState !== "proposed" || !proposal) return;

    setEvalState("evaluating");
    setPipelineStep("propose-trade");

    const controller = evaluateAction(
      {
        action: proposal.action,
        details: proposal.details,
        agentReasoning: proposal.selectionReasoning,
      },
      {
        onLog: (line) => {
          setLogLines((prev) => [...prev, line]);
          detectPipelineStep(line);
        },
        onOnchain: (step, status, txHash) => {
          const prefix = txHash
            ? `[Onchain] ${step}: ${status} (${txHash.slice(0, 10)}...)`
            : `[Onchain] ${step}: ${status}`;
          setLogLines((prev) => [...prev, prefix]);

          if (step === "execute" && status === "pending") {
            setPipelineStep("settle");
          }
        },
        onVerdict: (v) => {
          setVerdict(v);
          setEvalState("complete");
          setPipelineStep("complete");
          setCompletedTrades((prev) => [
            ...prev,
            {
              tradeNumber,
              action: proposal.action,
              verdict: v,
            },
          ]);
        },
        onError: (msg) => {
          setError(msg);
          setEvalState("proposed");
          setPipelineStep("idle");
        },
      }
    );

    abortRef.current = controller;
  }, [evalState, proposal, tradeNumber]);

  // ── New Trade: reset everything, increment counter ──

  const handleNewTrade = useCallback(() => {
    abortRef.current?.abort();
    abortRef.current = null;
    revealTimerRef.current.forEach(clearTimeout);
    revealTimerRef.current = [];
    setTradeNumber((n) => n + 1);
    setProposal(null);
    setOpportunities([]);
    setRevealedCount(0);
    allRevealedRef.current = false;
    dialogueBufferRef.current = "";
    setEvalState("idle");
    setPipelineStep("idle");
    setLogLines([]);
    setVerdict(null);
    setError(null);
    setDialogue("");
    setDialogueStreaming(false);
  }, []);

  function detectPipelineStep(line: string) {
    if (line.includes("[Step 1]")) {
      setPipelineStep("http-trigger");
    } else if (line.includes("[Step 2]")) {
      setPipelineStep("llm-query");
    } else if (line.includes("[Step 3] Querying")) {
      setPipelineStep("node-1");
      setTimeout(() => setPipelineStep("node-2"), 300);
      setTimeout(() => setPipelineStep("node-3"), 600);
    } else if (line.includes("[Step 3] Score:")) {
      setPipelineStep("consensus");
    } else if (
      line.includes("[Step 4]") ||
      line.includes("[Step 5]") ||
      line.includes("[Step 6]")
    ) {
      setPipelineStep("evm-write");
    }
  }

  const tradeTitle = proposal
    ? `Trade #${tradeNumber}: "${proposal.title}"`
    : `Trade #${tradeNumber}`;

  return (
    <div className="h-screen bg-surface p-4 flex flex-col gap-2 max-w-[1920px] mx-auto overflow-hidden">
      {/* Header + Trade title */}
      <header className="flex items-center justify-between pb-1.5 border-b border-surface-border shrink-0">
        <div className="flex items-center gap-3">
          <div className="w-7 h-7 rounded-lg bg-chainlink/20 flex items-center justify-center">
            <svg
              width="14"
              height="14"
              viewBox="0 0 24 24"
              fill="none"
              stroke="#375BD2"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
            </svg>
          </div>
          <div>
            <h1 className="text-sm font-semibold text-slate-100 leading-tight">
              Sentinel
            </h1>
            <p className="text-[9px] text-slate-500 font-mono uppercase tracking-widest">
              Proof-of-Reasoning for Onchain AI Agents
            </p>
          </div>
        </div>
        <h2 className="text-xs font-mono text-slate-400">
          {tradeTitle}
        </h2>
        <div className="flex items-center gap-4">
          <span className="text-[9px] text-slate-600 font-mono">
            A2A Trade • Chainlink DON • Sepolia
          </span>
          <div className="flex items-center gap-1.5">
            <div className="w-1.5 h-1.5 rounded-full bg-verdict-approved animate-pulse" />
            <span className="text-[9px] text-slate-500 font-mono">LIVE</span>
          </div>
        </div>
      </header>

      {/* Pipeline Stepper */}
      <PipelineStepper step={pipelineStep} />

      {/* Main split-screen */}
      <div className="grid grid-cols-2 gap-3 flex-1 min-h-0 overflow-hidden">
        <AgentPanel
          proposal={proposal}
          opportunities={opportunities}
          revealedCount={revealedCount}
          evalState={evalState}
          verdict={verdict}
          dialogue={dialogue}
          dialogueStreaming={dialogueStreaming}
        />
        <SentinelPanel
          proposal={proposal}
          step={pipelineStep}
          verdict={verdict}
        />
      </div>

      {/* Terminal Log */}
      <TerminalLog lines={logLines} />

      {/* Error display */}
      {error && (
        <div className="card border-2 border-verdict-blocked/40">
          <div className="flex items-center justify-between">
            <p className="text-xs text-verdict-blocked font-mono">{error}</p>
            <button
              onClick={evalState === "idle" ? handleGenerate : handleSubmit}
              className="px-3 py-1 text-xs font-mono text-white bg-chainlink rounded-lg hover:bg-chainlink/80 transition-colors"
            >
              Retry
            </button>
          </div>
        </div>
      )}

      {/* Action Log */}
      <ActionLog completedTrades={completedTrades} />

      {/* Controls */}
      <TradeControls
        tradeNumber={tradeNumber}
        evalState={evalState}
        onGenerate={handleGenerate}
        onSubmit={handleSubmit}
        onNewTrade={handleNewTrade}
      />
    </div>
  );
}
