// Static scenario input data (no evaluation results)
export interface ScenarioInput {
  id: number;
  title: string;
  action: string;
  details: string;
  agent: string;
  dialogue: string;
}

// Live evaluation result from CRE + onchain
export interface Verdict {
  approved: boolean;
  score: number;
  risk: string;
  factors: string[];
  txHash: string; // CRE verdict txHash (from workflow)
  proposeTxHash?: string; // proposeTrade tx
  verdictTxHash?: string; // reportVerdict tx (from CRE)
  executeTxHash?: string; // executeTrade tx (only if approved)
}

export type PipelineStep =
  | "idle"
  | "propose-trade"
  | "http-trigger"
  | "llm-query"
  | "node-1"
  | "node-2"
  | "node-3"
  | "consensus"
  | "evm-write"
  | "settle"
  | "complete";

export type EvaluationState = "idle" | "proposing" | "evaluating" | "complete";
