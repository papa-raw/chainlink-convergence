import { useState, useCallback, useRef } from "react";
import type { EvaluationState, PipelineStep, Verdict } from "../types";
import { scenarios } from "../data/scenarios";
import { evaluateAction } from "../api/sentinel";
import AgentPanel from "./AgentPanel";
import SentinelPanel from "./SentinelPanel";
import ActionLog from "./ActionLog";
import ScenarioRunner from "./ScenarioRunner";
import PipelineStepper from "./PipelineStepper";
import TerminalLog from "./TerminalLog";

interface CompletedScenario {
  id: number;
  action: string;
  verdict: Verdict;
}

export default function SentinelDashboard() {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [evalState, setEvalState] = useState<EvaluationState>("idle");
  const [pipelineStep, setPipelineStep] = useState<PipelineStep>("idle");
  const [logLines, setLogLines] = useState<string[]>([]);
  const [verdict, setVerdict] = useState<Verdict | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [completedScenarios, setCompletedScenarios] = useState<CompletedScenario[]>([]);

  const abortRef = useRef<AbortController | null>(null);

  const scenario = scenarios[currentIndex];

  const handleSubmit = useCallback(() => {
    if (evalState !== "idle") return;

    // Reset state
    setLogLines([]);
    setVerdict(null);
    setError(null);
    setEvalState("proposing");
    setPipelineStep("propose-trade");

    // Short delay to show "proposing" state, then start real evaluation
    setTimeout(() => {
      setEvalState("evaluating");

      const controller = evaluateAction(
        {
          actionId: scenario.id,
          agent: scenario.agent,
          action: scenario.action,
          details: scenario.details,
        },
        {
          onLog: (line) => {
            setLogLines((prev) => [...prev, line]);
            detectPipelineStep(line);
          },
          onOnchain: (step, status, txHash) => {
            // Append onchain events to terminal
            const prefix = txHash
              ? `[Onchain] ${step}: ${status} (${txHash.slice(0, 10)}...)`
              : `[Onchain] ${step}: ${status}`;
            setLogLines((prev) => [...prev, prefix]);

            // Update pipeline step
            if (step === "propose" && status === "confirmed") {
              setPipelineStep("http-trigger");
            } else if (step === "execute" && status === "pending") {
              setPipelineStep("settle");
            }
          },
          onVerdict: (v) => {
            setVerdict(v);
            setEvalState("complete");
            setPipelineStep("complete");
            setCompletedScenarios((prev) => [
              ...prev,
              { id: scenario.id, action: scenario.action, verdict: v },
            ]);
          },
          onError: (msg) => {
            setError(msg);
            setEvalState("idle");
            setPipelineStep("idle");
          },
        }
      );

      abortRef.current = controller;
    }, 500);
  }, [evalState, scenario]);

  function detectPipelineStep(line: string) {
    if (line.includes("[Step 1]")) {
      setPipelineStep("http-trigger");
    } else if (line.includes("[Step 2]")) {
      setPipelineStep("llm-query");
    } else if (line.includes("[Step 3] Querying")) {
      setPipelineStep("node-1");
      // Stagger node advancement for visual effect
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

  const handleNext = useCallback(() => {
    if (currentIndex < scenarios.length - 1) {
      abortRef.current?.abort();
      abortRef.current = null;
      setCurrentIndex((i) => i + 1);
      setEvalState("idle");
      setPipelineStep("idle");
      setLogLines([]);
      setVerdict(null);
      setError(null);
    }
  }, [currentIndex]);

  const handlePrev = useCallback(() => {
    if (currentIndex > 0) {
      abortRef.current?.abort();
      abortRef.current = null;
      setCurrentIndex((i) => i - 1);
      setEvalState("idle");
      setPipelineStep("idle");
      setLogLines([]);
      setVerdict(null);
      setError(null);
    }
  }, [currentIndex]);

  return (
    <div className="h-screen bg-surface p-4 flex flex-col gap-2 max-w-[1920px] mx-auto overflow-hidden">
      {/* Header + Scene title (single row) */}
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
          Scene {scenario.id}:{" "}
          <span className="text-slate-200 font-semibold">
            "{scenario.title}"
          </span>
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
        <AgentPanel scenario={scenario} evalState={evalState} verdict={verdict} />
        <SentinelPanel scenario={scenario} step={pipelineStep} verdict={verdict} />
      </div>

      {/* Terminal Log */}
      <TerminalLog lines={logLines} />

      {/* Error display */}
      {error && (
        <div className="card border-2 border-verdict-blocked/40">
          <div className="flex items-center justify-between">
            <p className="text-xs text-verdict-blocked font-mono">{error}</p>
            <button
              onClick={handleSubmit}
              className="px-3 py-1 text-xs font-mono text-white bg-chainlink rounded-lg hover:bg-chainlink/80 transition-colors"
            >
              Retry
            </button>
          </div>
        </div>
      )}

      {/* Action Log */}
      <ActionLog completedScenarios={completedScenarios} />

      {/* Controls */}
      <ScenarioRunner
        currentIndex={currentIndex}
        total={scenarios.length}
        evalState={evalState}
        onPrev={handlePrev}
        onNext={handleNext}
        onSubmit={handleSubmit}
      />
    </div>
  );
}
