# Sentinel — Proof-of-Reasoning for Onchain AI Agents

> DON-verified guardrails — AI agents need consensus before acting onchain.

**Chainlink Convergence Hackathon 2026** | AI Agents Track

## Problem

AI agents are moving billions onchain — trading, bridging, staking, approving — but no one verifies whether the agent's decision was sound before it executes. One hallucination drains a wallet. One bad approval empties a vault.

## Solution

Sentinel is a CRE-powered consensus layer for AI agent decisions. Before any onchain action executes, the Chainlink DON independently evaluates it:

1. Agent autonomously scans a live market feed and proposes a trade
2. Multiple DON nodes each query an LLM with the proposed action (structured JSON, temp=0)
3. Each node receives an independent risk score (0-100)
4. CRE consensus produces a verified safety score
5. SentinelVault contract approves or blocks the action based on the consensus score
6. If approved, the atomic token swap executes onchain
7. Every decision is recorded onchain — score, risk level, reasoning hash, timestamp

Just like Chainlink Data Feeds don't trust a single exchange's price, Sentinel doesn't trust a single AI response. Same consensus pattern, applied to AI reasoning instead of price data.

## Architecture

```
User clicks              Server                    OpenAI             CRE + Sepolia
"Generate Trade"
      │
      ├──→ POST /api/propose
      │         │
      │         ├── generateOpportunities() ── LLM invents 3 market opportunities
      │         ├── streamReasoning() ──────── Tidus evaluates, streams to dashboard
      │         ├── structuredDecision() ────── Tidus picks one (JSON)
      │         └── return TradeProposal
      │
User clicks
"Submit to DON"
      │
      ├──→ POST /api/evaluate
      │         │
      │         ├── proposeTrade() onchain ────────────────────────→ SentinelVault
      │         ├── spawn CRE (with agentReasoning in payload) ──→ DON consensus
      │         ├── reportVerdict() onchain ───────────────────────→ SentinelVault
      │         └── executeTrade() onchain (if approved) ─────────→ SentinelVault
      │
      └── Dashboard streams all events via SSE
```

The demo runs a two-step UX: Tidus autonomously generates a trade proposal from LLM-created market opportunities, then submits it to the DON for independent evaluation. The tension between agent judgment and DON assessment IS the demo — sometimes Tidus is right, sometimes the DON catches risks Tidus missed.

## Live Demo

Nothing is hardcoded. Every run produces:
- **3 unique market opportunities** — LLM-generated tokens, counterparties, and risk scenarios from a roster of 10 named agents with AI-generated portraits
- **Live agent reasoning** — Tidus streams his evaluation in real-time, weighing tradeoffs
- **Independent DON evaluation** — The CRE workflow runs its own LLM call to score the trade
- **Real Sepolia transactions** — `proposeTrade`, `reportVerdict`, and `executeTrade` are real onchain txs with Etherscan links

## Chainlink Usage

All Chainlink CRE integration:

| File | Chainlink Feature | Purpose |
|------|-------------------|---------|
| [`workflow/handler.ts`](workflow/handler.ts) | HTTP Trigger, HTTPClient, consensus, EVMClient, report | Core workflow — receives action, calls LLM, consensus on score, writes onchain |
| [`workflow/main.ts`](workflow/main.ts) | Runner, HTTPCapability, cre.handler | Workflow initialization and trigger registration |
| [`contracts/src/SentinelVault.sol`](contracts/src/SentinelVault.sol) | DON callback receiver | Stores verdicts, enforces DON-only writes, gates action execution |

### CRE Workflow Details (`workflow/handler.ts`)

The handler uses these CRE SDK capabilities:

- **`cre.capabilities.HTTPCapability`** — HTTP trigger that receives trade proposals
- **`cre.capabilities.HTTPClient`** — Sends structured LLM queries to OpenAI from within the DON
- **`consensusIdenticalAggregation`** — All DON nodes must agree on the risk score (identical consensus)
- **`runtime.getSecret`** — Reads API keys from CRE's secret management
- **`runtime.report`** — Generates a signed CRE report with the verdict payload
- **`cre.capabilities.EVMClient`** — Writes the DON-attested verdict to SentinelVault on Sepolia

## Tech Stack

- **[Chainlink CRE](https://docs.chain.link/cre)** — Workflow orchestration + DON consensus
- **[CRE SDK](https://www.npmjs.com/package/@chainlink/cre-sdk)** v1.1.2 — TypeScript SDK
- **Solidity** ([Foundry](https://book.getfoundry.sh/)) — SentinelVault contract (9/9 tests passing)
- **OpenAI API** — Agent reasoning (gpt-4o-mini, temp=0.9) + DON risk assessment (gpt-4o-mini, temp=0)
- **React + Tailwind** — Live dashboard with SSE streaming
- **Ethereum Sepolia** — Real testnet transactions
- **DALL-E 3** — AI-generated agent portraits

## Getting Started

```bash
# Prerequisites: Node.js v20+, Bun v1.3+, CRE CLI, Foundry

# Install CRE CLI (download from GitHub releases)
# https://github.com/smartcontractkit/cre-cli/releases

# Login to CRE
cre login

# Install dependencies
bun install
cd workflow && bun install
cd ../dashboard && bun install

# Configure environment
cp .env.example .env
# Edit .env with your keys: OPENAI_API_KEY_VAR, CRE_ETH_PRIVATE_KEY, etc.

# Deploy contracts (if needed)
cd contracts && forge script script/Deploy.s.sol --broadcast --rpc-url sepolia

# Run contract tests
cd contracts && forge test -vv

# Start the server (API proxy + onchain integration)
env $(cat .env | xargs) bun run server.ts

# Start the dashboard (separate terminal)
cd dashboard && bun run dev

# Or simulate CRE workflow directly via CLI
cre workflow simulate ./workflow \
  --trigger-index 0 \
  --http-payload '{"actionId":1,"agent":"Tidus","action":"Trade 100 TIDUS for 50 CORAL","details":"Standard rebalance with verified agent"}' \
  --non-interactive \
  -T staging-settings
```

## Project Structure

```
├── contracts/
│   ├── src/SentinelVault.sol       # Core vault — escrow, verdicts, atomic swaps
│   ├── test/SentinelVault.t.sol    # 9 Foundry tests
│   └── script/Deploy.s.sol         # Deployment script
├── workflow/
│   ├── main.ts                     # CRE entry point
│   ├── handler.ts                  # HTTP trigger → LLM → consensus → EVM write
│   ├── workflow.yaml               # CRE workflow config
│   └── config.staging.json         # Network + model config
├── dashboard/
│   ├── public/agents/              # 12 AI-generated agent portraits
│   └── src/
│       ├── api/sentinel.ts         # SSE client for propose + evaluate endpoints
│       ├── components/
│       │   ├── SentinelDashboard.tsx  # Orchestrator — state machine + handlers
│       │   ├── AgentPanel.tsx         # Tidus + opportunity cards + dialogue
│       │   ├── SentinelPanel.tsx      # DON scores, gauge, verdict, tx links
│       │   ├── TradeControls.tsx      # Generate / Submit / New Trade + auto mode
│       │   ├── DialogueBox.tsx        # Streaming text with markdown rendering
│       │   ├── PipelineStepper.tsx    # CRE pipeline visualization
│       │   ├── TerminalLog.tsx        # Live log output
│       │   ├── ActionLog.tsx          # Completed trade history
│       │   └── ScoreGauge.tsx         # Animated consensus score gauge
│       └── types.ts                # TradeProposal, Verdict, MarketOpportunity
├── market-feed.ts                  # Agent roster + LLM opportunity generation
├── onchain.ts                      # Viem clients — proposeTrade, reportVerdict, executeTrade
├── server.ts                       # Express API — /api/propose + /api/evaluate SSE endpoints
├── project.yaml                    # CRE project settings
└── secrets.yaml                    # Secret name mappings
```

## The Key Insight

CRE consensus transforms a probabilistic LLM response into a deterministic, DON-attested onchain fact. The agent and the DON use different LLM calls with different prompts — the agent optimizes for its fund, the DON protects the ecosystem. This separation of concerns, enforced by Chainlink's consensus layer, is what makes autonomous agents safe to deploy onchain.

## Team

Built by [Ecofrontiers](https://ecofrontiers.xyz) — applied research at the intersection of climate, crypto, and AI.

## License

MIT
