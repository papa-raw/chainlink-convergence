import express from "express";
import { spawn } from "child_process";
import { parseEther } from "viem";
import {
  proposeTrade,
  executeTrade,
  ensureApprovals,
  checkSetup,
  tidusAccount,
  coralAccount,
  TIDUS_TOKEN_ADDRESS,
  CORAL_TOKEN_ADDRESS,
} from "./onchain";

const app = express();
const PORT = 3001;
const CRE_CWD = "/Users/pat/Desktop/1_projects/chainlink-convergence";
const TIMEOUT_MS = 120_000; // 2 min for CRE + onchain

app.use(express.json());

// CORS headers (fallback if Vite proxy isn't used)
app.use((_req, res, next) => {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
  next();
});

app.options("/api/evaluate", (_req, res) => res.sendStatus(204));

// Serve wallet/token info for the dashboard
app.get("/api/agents", (_req, res) => {
  res.json({
    tidus: {
      address: tidusAccount.address,
      token: TIDUS_TOKEN_ADDRESS,
      symbol: "TIDUS",
    },
    coral: {
      address: coralAccount.address,
      token: CORAL_TOKEN_ADDRESS,
      symbol: "CORAL",
    },
  });
});

app.post("/api/evaluate", async (req, res) => {
  const { actionId, agent, action, details } = req.body;

  if (!action || !details) {
    res.status(400).json({ error: "Missing action or details" });
    return;
  }

  // SSE headers
  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Connection", "keep-alive");
  res.flushHeaders();

  let finished = false;
  function finish() {
    if (finished) return;
    finished = true;
    clearTimeout(timeout);
    res.end();
  }

  function safeSend(data: Record<string, unknown>) {
    if (finished) return;
    res.write(`data: ${JSON.stringify(data)}\n\n`);
  }

  const timeout = setTimeout(() => {
    safeSend({ type: "error", message: "Workflow timed out (120s)" });
    finish();
  }, TIMEOUT_MS);

  // ── Phase 1: Propose trade onchain ────────────────────────────────
  safeSend({ type: "onchain", step: "propose", status: "pending" });

  let tradeId: bigint;
  let proposeTxHash: string;

  try {
    // Parse amounts from the action text, or use defaults
    const amountA = parseEther("100"); // 100 TIDUS
    const amountB = parseEther("50"); // 50 CORAL

    const result = await proposeTrade(amountA, amountB);
    tradeId = result.tradeId;
    proposeTxHash = result.txHash;

    safeSend({
      type: "onchain",
      step: "propose",
      status: "confirmed",
      txHash: proposeTxHash,
    });
    safeSend({
      type: "log",
      line: `[Onchain] proposeTrade confirmed (tradeId: ${tradeId}): ${proposeTxHash}`,
    });
  } catch (err: any) {
    safeSend({
      type: "onchain",
      step: "propose",
      status: "error",
      message: err.message || "proposeTrade failed",
    });
    safeSend({ type: "done", code: 1 });
    finish();
    return;
  }

  // ── Phase 2: CRE evaluation (pass tradeId as actionId) ───────────
  const payload = JSON.stringify({
    actionId: Number(tradeId),
    agent,
    action,
    details,
  });

  const child = spawn(
    "/Users/pat/.local/bin/cre",
    [
      "workflow",
      "simulate",
      "./workflow",
      "--trigger-index",
      "0",
      "--http-payload",
      payload,
      "--non-interactive",
      "-T",
      "staging-settings",
    ],
    { cwd: CRE_CWD, stdio: ["ignore", "pipe", "pipe"] }
  );

  // Track verdict from CRE logs
  let creScore = 0;
  let creApproved = false;
  let creTxHash = "";

  let buffer = "";

  child.stdout.on("data", (chunk: Buffer) => {
    buffer += chunk.toString();
    const lines = buffer.split("\n");
    buffer = lines.pop() || "";

    for (const raw of lines) {
      const line = raw.trim();
      if (!line) continue;

      if (line.includes("[USER LOG]")) {
        const cleaned = line.replace(/.*\[USER LOG\]\s*/, "");
        safeSend({ type: "log", line: cleaned });

        // Parse verdict from CRE logs
        const scoreMatch = cleaned.match(
          /\[Step 3\] Score:\s*(\d+),\s*Risk:\s*\w+,\s*Approved:\s*(\w+)/
        );
        if (scoreMatch) {
          creScore = parseInt(scoreMatch[1], 10);
          creApproved = scoreMatch[2] === "true";
        }

        const txMatch = cleaned.match(
          /Verdict written onchain:\s*(0x[a-fA-F0-9]+)/
        );
        if (txMatch) {
          creTxHash = txMatch[1];
        }
      }
    }
  });

  child.stderr.on("data", (_chunk: Buffer) => {
    // CRE init messages go to stderr — ignore
  });

  child.on("close", async (code) => {
    // Flush remaining buffer
    if (buffer.trim()) {
      const line = buffer.trim();
      if (line.includes("[USER LOG]")) {
        const cleaned = line.replace(/.*\[USER LOG\]\s*/, "");
        safeSend({ type: "log", line: cleaned });

        const txMatch = cleaned.match(
          /Verdict written onchain:\s*(0x[a-fA-F0-9]+)/
        );
        if (txMatch) creTxHash = txMatch[1];
      }
    }

    if (code !== 0) {
      safeSend({ type: "done", code: code ?? 1 });
      finish();
      return;
    }

    // Send the verdict txHash as an onchain event
    if (creTxHash) {
      safeSend({
        type: "onchain",
        step: "verdict",
        status: "confirmed",
        txHash: creTxHash,
      });
    }

    // ── Phase 3: Execute trade if approved ──────────────────────────
    if (creApproved) {
      safeSend({ type: "onchain", step: "execute", status: "pending" });

      try {
        const execResult = await executeTrade(tradeId);
        safeSend({
          type: "onchain",
          step: "execute",
          status: "confirmed",
          txHash: execResult.txHash,
        });
        safeSend({
          type: "log",
          line: `[Onchain] executeTrade confirmed — atomic swap complete: ${execResult.txHash}`,
        });
      } catch (err: any) {
        safeSend({
          type: "onchain",
          step: "execute",
          status: "error",
          message: err.message || "executeTrade failed",
        });
        safeSend({
          type: "log",
          line: `[Onchain] executeTrade failed: ${err.message}`,
        });
      }
    } else {
      safeSend({
        type: "log",
        line: "[Onchain] Trade BLOCKED — no execution, no token swap",
      });
    }

    safeSend({ type: "done", code: 0 });
    finish();
  });

  child.on("error", (err) => {
    safeSend({ type: "error", message: err.message });
    finish();
  });

  // Clean up if client disconnects
  res.on("close", () => {
    if (!finished) {
      finished = true;
      clearTimeout(timeout);
      child.kill("SIGTERM");
    }
  });
});

// ── Startup ─────────────────────────────────────────────────────────────

async function startup() {
  console.log("[startup] Checking onchain setup...");
  const ok = await checkSetup();
  if (!ok) {
    console.warn(
      "[startup] WARNING: Token balances not detected. Deploy contracts first."
    );
  } else {
    console.log("[startup] Ensuring token approvals...");
    await ensureApprovals();
    console.log("[startup] Onchain setup verified.");
  }

  app.listen(PORT, () => {
    console.log(`Sentinel API proxy listening on port ${PORT}`);
    console.log(`Tidus: ${tidusAccount.address}`);
    console.log(`Coral: ${coralAccount.address}`);
  });
}

startup();
