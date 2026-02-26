import type { Verdict } from "../types";

const API_BASE = "/api";

interface EvaluateCallbacks {
  onLog: (line: string) => void;
  onVerdict: (verdict: Verdict) => void;
  onError: (error: string) => void;
  onOnchain: (step: string, status: string, txHash?: string) => void;
}

export function evaluateAction(
  action: { actionId: number; agent: string; action: string; details: string },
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

          const json = line.slice(6);
          let event: {
            type: string;
            line?: string;
            message?: string;
            code?: number;
            step?: string;
            status?: string;
            txHash?: string;
          };
          try {
            event = JSON.parse(json);
          } catch {
            continue;
          }

          if (event.type === "log" && event.line) {
            callbacks.onLog(event.line);
            parseVerdictFromLine(event.line);
          } else if (event.type === "onchain" && event.step && event.status) {
            callbacks.onOnchain(event.step, event.status, event.txHash);

            // Accumulate txHashes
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
            // Emit the accumulated verdict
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

      // Stream ended without a "done" event — build verdict from what we have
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
    // [Step 3] Score: X, Risk: Y, Approved: Z
    const scoreMatch = line.match(
      /\[Step 3\] Score:\s*(\d+),\s*Risk:\s*(\w+),\s*Approved:\s*(\w+)/
    );
    if (scoreMatch) {
      score = parseInt(scoreMatch[1], 10);
      risk = scoreMatch[2];
      approved = scoreMatch[3] === "true";
    }

    // [Step 3] Factors: A; B; C
    const factorsMatch = line.match(/\[Step 3\] Factors:\s*(.+)/);
    if (factorsMatch) {
      factors = factorsMatch[1].split(";").map((f) => f.trim());
    }

    // [Step 6] Verdict written onchain: 0x...
    const txMatch = line.match(/Verdict written onchain:\s*(0x[a-fA-F0-9]+)/);
    if (txMatch) {
      txHash = txMatch[1];
    }

    // Action BLOCKED
    if (line.includes("Action BLOCKED") && !txHash) {
      txHash = "blocked";
    }
  }

  return controller;
}
