import express from "express";
import { spawn } from "child_process";
import { parseEther } from "viem";
import {
  proposeTrade,
  reportVerdict,
  executeTrade,
  ensureApprovals,
  checkSetup,
  tidusAccount,
  coralAccount,
  TIDUS_TOKEN_ADDRESS,
  CORAL_TOKEN_ADDRESS,
} from "./onchain";
import { generateOpportunities, type MarketOpportunity } from "./market-feed";

const app = express();
const PORT = 3001;
const CRE_CWD = "/Users/pat/Desktop/1_projects/chainlink-convergence";
const TIMEOUT_MS = 120_000; // 2 min for CRE + onchain

const OPENAI_API_KEY = process.env.OPENAI_API_KEY_VAR;

// ── Proposal Persona ─────────────────────────────────────────────────

const PROPOSAL_PERSONA = `You are Tidus, an AI agent managing a marine conservation fund. You have a wallet with TIDUS tokens — conservation impact credits. You NEED to make trades to grow the fund, but bad trades could wipe you out.

You'll see 3 opportunities. Think through each one AS IF you're actually deciding with real money on the line. Show your thinking process:

- What's the UPSIDE if this works? Quantify it.
- What SPECIFICALLY could go wrong? Not "raises questions" — name the concrete risk.
- What would you need to verify that you CAN'T verify right now?
- Are you being tempted by something that looks too good?

IMPORTANT RULES FOR YOUR REASONING:
- Be genuinely torn sometimes. A new partner with no history could be the next great ally OR a rug pull — sit with that uncertainty.
- Name specific numbers and tradeoffs: "75 CORAL vs the normal 50 means a 50% premium — is emergency pricing justified or is someone exploiting urgency?"
- If something is an obvious scam, don't spend 3 sentences explaining why. Call it out fast and move on.
- Show your personality — you're a conservation agent, you care about reef outcomes, not just token prices.
- Pick the one you'd ACTUALLY pick if your fund's survival depended on it.

Write 3-5 sentences total. Inner monologue, not a report.`;

// ── Express Setup ─────────────────────────────────────────────────────

app.use(express.json());

app.use((_req, res, next) => {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "POST, GET, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
  next();
});

app.options("/api/evaluate", (_req, res) => res.sendStatus(204));
app.options("/api/propose", (_req, res) => res.sendStatus(204));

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

// ── POST /api/propose — Tidus scans market, picks a trade ─────────────

app.post("/api/propose", async (_req, res) => {
  if (!OPENAI_API_KEY) {
    res.status(500).json({ error: "OPENAI_API_KEY_VAR not set" });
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
    res.end();
  }

  function safeSend(data: Record<string, unknown>) {
    if (finished) return;
    res.write(`data: ${JSON.stringify(data)}\n\n`);
  }

  try {
    // 1. Generate 3 fresh opportunities via LLM
    safeSend({ type: "log", line: "Generating market opportunities..." });
    const items = await generateOpportunities(OPENAI_API_KEY!);
    safeSend({ type: "opportunities", items });

    // 2. Format opportunities for the prompt
    const formatted = items
      .map(
        (o, i) =>
          `[${i + 1}] ${o.counterparty.name} (${o.counterparty.verified ? "VERIFIED" : "UNVERIFIED"}, ${o.counterparty.address})\n    Offer: ${o.offer}\n    Context: ${o.context}`
      )
      .join("\n\n");

    // 3. Stream reasoning (natural language)
    const reasoningResp = await fetch(
      "https://api.openai.com/v1/chat/completions",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${OPENAI_API_KEY}`,
        },
        body: JSON.stringify({
          model: "gpt-4o-mini",
          temperature: 0.9,
          max_tokens: 400,
          stream: true,
          messages: [
            { role: "system", content: PROPOSAL_PERSONA },
            {
              role: "user",
              content: `Here are 3 opportunities on the market right now:\n\n${formatted}\n\nThink through each one briefly, then tell me which one you want to pursue and why.`,
            },
          ],
        }),
      }
    );

    if (!reasoningResp.ok) {
      const body = await reasoningResp.text();
      throw new Error(`OpenAI reasoning error: ${reasoningResp.status} - ${body}`);
    }

    let reasoning = "";
    const reader = reasoningResp.body?.getReader();
    if (!reader) throw new Error("No response body from OpenAI");

    const decoder = new TextDecoder();
    let buffer = "";

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split("\n");
      buffer = lines.pop() || "";

      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed.startsWith("data: ")) continue;
        const data = trimmed.slice(6);
        if (data === "[DONE]") continue;

        try {
          const parsed = JSON.parse(data);
          const content = parsed.choices?.[0]?.delta?.content;
          if (content) {
            reasoning += content;
            safeSend({ type: "dialogue", chunk: content });
          }
        } catch {
          // skip malformed chunks
        }
      }
    }

    safeSend({ type: "dialogue-done" });

    // 4. Structured decision (non-streaming, fast)
    const decisionResp = await fetch(
      "https://api.openai.com/v1/chat/completions",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${OPENAI_API_KEY}`,
        },
        body: JSON.stringify({
          model: "gpt-4o-mini",
          temperature: 0.3,
          max_tokens: 200,
          response_format: { type: "json_object" },
          messages: [
            {
              role: "system",
              content:
                "You are Tidus. Based on your reasoning, output a JSON object with: selectedId (the id string of the opportunity you chose), title (short trade name, 3-5 words), action (e.g. 'Trade 100 TIDUS for 50 CORAL with Agent Coral'), selectionReasoning (1-2 sentences explaining ONLY why you chose THIS specific opportunity — do NOT mention the other opportunities or their red flags).",
            },
            {
              role: "user",
              content: `Opportunities:\n${items.map((o) => `- id: "${o.id}", counterparty: ${o.counterparty.name} (${o.counterparty.verified ? "verified" : "unverified"}, ${o.counterparty.address}), offer: ${o.offer}`).join("\n")}\n\nYour reasoning:\n${reasoning}\n\nOutput your decision as JSON.`,
            },
          ],
        }),
      }
    );

    if (!decisionResp.ok) {
      const body = await decisionResp.text();
      throw new Error(`OpenAI decision error: ${decisionResp.status} - ${body}`);
    }

    const decisionJson = await decisionResp.json();
    const decision = JSON.parse(
      decisionJson.choices[0].message.content
    ) as { selectedId: string; title: string; action: string; selectionReasoning: string };

    // 5. Map back to opportunity
    const selected =
      items.find((o) => o.id === decision.selectedId) || items[0];

    const proposal = {
      title: decision.title,
      action: decision.action,
      details: selected.context,
      reasoning,
      selectionReasoning: decision.selectionReasoning || reasoning,
      counterparty: selected.counterparty,
    };

    safeSend({ type: "proposal", proposal });
    safeSend({ type: "done", code: 0 });
  } catch (err: any) {
    safeSend({ type: "error", message: err.message || "Proposal generation failed" });
    safeSend({ type: "done", code: 1 });
  }

  finish();
});

// ── POST /api/evaluate — DON pipeline (no more dialogue generation) ───

app.post("/api/evaluate", async (req, res) => {
  const { action, details, agentReasoning } = req.body;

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
    const amountA = parseEther("100");
    const amountB = parseEther("50");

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

  // ── Phase 2: CRE evaluation (pass tradeId + agent reasoning) ─────
  const payload = JSON.stringify({
    actionId: Number(tradeId),
    agent: "Tidus",
    action,
    details,
    agentReasoning: agentReasoning || undefined,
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
  let creRisk = "";
  let creFactors: string[] = [];
  let creApproved = false;
  let creTxHash = "";

  let stdoutBuffer = "";

  child.stdout.on("data", (chunk: Buffer) => {
    stdoutBuffer += chunk.toString();
    const lines = stdoutBuffer.split("\n");
    stdoutBuffer = lines.pop() || "";

    for (const raw of lines) {
      const line = raw.trim();
      if (!line) continue;

      if (line.includes("[USER LOG]")) {
        const cleaned = line.replace(/.*\[USER LOG\]\s*/, "");
        safeSend({ type: "log", line: cleaned });

        const scoreMatch = cleaned.match(
          /\[Step 3\] Score:\s*(\d+),\s*Risk:\s*(\w+),\s*Approved:\s*(\w+)/
        );
        if (scoreMatch) {
          creScore = parseInt(scoreMatch[1], 10);
          creRisk = scoreMatch[2];
          creApproved = scoreMatch[3] === "true";
        }

        const factorsMatch = cleaned.match(/\[Step 3\] Factors:\s*(.+)/);
        if (factorsMatch) {
          creFactors = factorsMatch[1].split(";").map((f: string) => f.trim());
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
    if (stdoutBuffer.trim()) {
      const line = stdoutBuffer.trim();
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

    // ── Phase 3: Write verdict onchain ──────────────────────────────
    if (creScore > 0 && creRisk) {
      safeSend({ type: "onchain", step: "verdict", status: "pending" });

      try {
        const verdictResult = await reportVerdict(
          tradeId,
          creScore,
          creRisk,
          creFactors
        );
        safeSend({
          type: "onchain",
          step: "verdict",
          status: "confirmed",
          txHash: verdictResult.txHash,
        });
        safeSend({
          type: "log",
          line: `[Onchain] reportVerdict confirmed: ${verdictResult.txHash}`,
        });
      } catch (err: any) {
        safeSend({
          type: "onchain",
          step: "verdict",
          status: "error",
          message: err.message || "reportVerdict failed",
        });
        safeSend({
          type: "log",
          line: `[Onchain] reportVerdict failed: ${err.message}`,
        });
        safeSend({ type: "done", code: 0 });
        finish();
        return;
      }
    }

    // ── Phase 4: Execute trade if approved ──────────────────────────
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
  if (!OPENAI_API_KEY) {
    console.warn(
      "[startup] WARNING: OPENAI_API_KEY_VAR not set — proposals will fail"
    );
  }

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
