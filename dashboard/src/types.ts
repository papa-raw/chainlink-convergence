// Market opportunity from the feed
export interface MarketOpportunity {
  id: string;
  counterparty: {
    name: string;
    address: string;
    verified: boolean;
    description: string;
    avatar: string;
  };
  offer: string;
  context: string;
  riskProfile: "safe" | "moderate" | "risky" | "scam";
}

// Agent-generated trade proposal
export interface TradeProposal {
  title: string;
  action: string;
  details: string;
  reasoning: string;
  selectionReasoning: string;
  counterparty: {
    name: string;
    address: string;
    verified: boolean;
    description: string;
    avatar: string;
  };
}

// Live evaluation result from CRE + onchain
export interface Verdict {
  approved: boolean;
  score: number;
  risk: string;
  factors: string[];
  txHash: string;
  proposeTxHash?: string;
  verdictTxHash?: string;
  executeTxHash?: string;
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

export type EvaluationState =
  | "idle"        // waiting for user
  | "scanning"    // opportunities appearing one by one
  | "reasoning"   // Tidus streaming evaluation
  | "proposed"    // proposal ready, awaiting submit
  | "evaluating"  // DON pipeline running
  | "complete";   // verdict in
