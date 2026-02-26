import type { MarketOpportunity, TradeProposal, Verdict } from "../types";

const API_BASE = "/api";

// ── Propose — Tidus scans market, streams reasoning, returns proposal ──

interface ProposeCallbacks {
  onOpportunities: (items: MarketOpportunity[]) => void;
  onDialogue: (chunk: string) => void;
  onDialogueDone: () => void;
  onProposal: (proposal: TradeProposal) => void;
  onLog: (line: string) => void;
  onError: (error: string) => void;
}

export function proposeAction(callbacks: ProposeCallbacks): AbortController {
  const controller = new AbortController();

  fetch(`${API_BASE}/propose`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: "{}",
    signal: controller.signal,
  })
    .then(async (res) => {
      if (!res.ok) {
        callbacks.onError(`API error: ${res.status}`);
        return;
      }

      const reader = res.body?.getReader();
      if (!reader) {
        callbacks.onError("No response body");
        return;
      }

      const decoder = new TextDecoder();
      let buffer = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() || "";

        for (const raw of lines) {
          const line = raw.trim();
          if (!line.startsWith("data: ")) continue;

          let event: Record<string, any>;
          try {
            event = JSON.parse(line.slice(6));
          } catch {
            continue;
          }

          if (event.type === "opportunities" && event.items) {
            callbacks.onOpportunities(event.items as MarketOpportunity[]);
          } else if (event.type === "dialogue" && event.chunk) {
            callbacks.onDialogue(event.chunk);
          } else if (event.type === "dialogue-done") {
            callbacks.onDialogueDone();
          } else if (event.type === "proposal" && event.proposal) {
            callbacks.onProposal(event.proposal as TradeProposal);
          } else if (event.type === "log" && event.line) {
            callbacks.onLog(event.line);
          } else if (event.type === "error") {
            callbacks.onError(event.message || "Proposal failed");
          } else if (event.type === "done" && event.code !== 0) {
            callbacks.onError(`Proposal failed (code ${event.code})`);
          }
        }
      }
    })
    .catch((err) => {
      if (err.name === "AbortError") return;
      callbacks.onError(err.message || "Network error");
    });

  return controller;
}

// ── Evaluate — DON pipeline (onchain + CRE) ───────────────────────────

interface EvaluateCallbacks {
  onLog: (line: string) => void;
  onVerdict: (verdict: Verdict) => void;
  onError: (error: string) => void;
  onOnchain: (step: string, status: string, txHash?: string) => void;
}

export function evaluateAction(
  action: {
    action: string;
    details: string;
    agentReasoning?: string;
  },
  callbacks: EvaluateCallbacks
): AbortController {
  const controller = new AbortController();

  // Accumulated state for building the verdict from log lines
  let score = 0;
  let risk = "";
  let factors: string[] = [];
  let approved = false;
  let txHash = "";

  // Onchain txHashes
  let proposeTxHash = "";
  let verdictTxHash = "";
  let executeTxHash = "";

  fetch(`${API_BASE}/evaluate`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(action),
    signal: controller.signal,
  })
    .then(async (res) => {
      if (!res.ok) {
        callbacks.onError(`API error: ${res.status}`);
        return;
      }

      const reader = res.body?.getReader();
      if (!reader) {
        callbacks.onError("No response body");
        return;
      }

      const decoder = new TextDecoder();
      let buffer = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() || "";

        for (const raw of lines) {
          const line = raw.trim();
          if (!line.startsWith("data: ")) continue;

          let event: Record<string, any>;
          try {
            event = JSON.parse(line.slice(6));
          } catch {
            continue;
          }

          if (event.type === "log" && event.line) {
            callbacks.onLog(event.line);
            parseVerdictFromLine(event.line);
          } else if (event.type === "onchain" && event.step && event.status) {
            callbacks.onOnchain(event.step, event.status, event.txHash);

            if (event.status === "confirmed" && event.txHash) {
              if (event.step === "propose") proposeTxHash = event.txHash;
              if (event.step === "verdict") verdictTxHash = event.txHash;
              if (event.step === "execute") executeTxHash = event.txHash;
            }
          } else if (event.type === "error") {
            callbacks.onError(event.message || "Unknown CRE error");
            return;
          } else if (event.type === "done") {
            if (event.code !== 0) {
              callbacks.onError(`CRE exited with code ${event.code}`);
              return;
            }
            callbacks.onVerdict({
              score,
              risk,
              factors,
              approved,
              txHash,
              proposeTxHash: proposeTxHash || undefined,
              verdictTxHash: verdictTxHash || undefined,
              executeTxHash: executeTxHash || undefined,
            });
            return;
          }
        }
      }

      // Stream ended without a "done" event
      if (score > 0 || risk) {
        callbacks.onVerdict({
          score,
          risk,
          factors,
          approved,
          txHash,
          proposeTxHash: proposeTxHash || undefined,
          verdictTxHash: verdictTxHash || undefined,
          executeTxHash: executeTxHash || undefined,
        });
      } else {
        callbacks.onError("Stream ended without verdict");
      }
    })
    .catch((err) => {
      if (err.name === "AbortError") return;
      callbacks.onError(err.message || "Network error");
    });

  function parseVerdictFromLine(line: string) {
    const scoreMatch = line.match(
      /\[Step 3\] Score:\s*(\d+),\s*Risk:\s*(\w+),\s*Approved:\s*(\w+)/
    );
    if (scoreMatch) {
      score = parseInt(scoreMatch[1], 10);
      risk = scoreMatch[2];
      approved = scoreMatch[3] === "true";
    }

    const factorsMatch = line.match(/\[Step 3\] Factors:\s*(.+)/);
    if (factorsMatch) {
      factors = factorsMatch[1].split(";").map((f) => f.trim());
    }

    const txMatch = line.match(/Verdict written onchain:\s*(0x[a-fA-F0-9]+)/);
    if (txMatch) {
      txHash = txMatch[1];
    }

    if (line.includes("Action BLOCKED") && !txHash) {
      txHash = "blocked";
    }
  }

  return controller;
}
