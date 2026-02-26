# Chainlink Convergence Hackathon — Sentinel

## Project: Sentinel — Proof-of-Reasoning for Onchain AI Agents

**Hackathon:** Chainlink Convergence — https://chain.link/hackathon
**Track:** AI Agents
**Deadline:** March 8, 2026 (submission) → March 27, 2026 (winners announced)
**Repo:** https://github.com/papa-raw/chainlink-convergence
**Submission form:** https://airtable.com/appgJctAaKPFkMKrW/pagPPG1kBRC0C54w6/form
**Prize pool:** $120K+

---

## Concept

**One-liner (78 chars):**
DON-verified guardrails — AI agents need consensus before acting onchain

**The problem:** AI agents are moving billions onchain — trading, bridging, staking, approving — but no one verifies whether the agent's decision was sound before it executes. One hallucination drains a wallet. One bad approval empties a vault.

**The solution:** Sentinel is a CRE-powered consensus layer for AI agent decisions. Before any onchain action executes, the Chainlink DON independently evaluates it: multiple nodes query an LLM with the proposed action, each receives an independent risk assessment, and CRE's median consensus produces a verified safety score.

**The killer analogy:** Just like Chainlink Data Feeds don't trust a single exchange's price, Sentinel doesn't trust a single AI response. Same median-consensus pattern, applied to AI reasoning instead of price data.

**Core insight:** CRE consensus transforms a probabilistic LLM response into a deterministic, DON-attested onchain fact.

---

## Architecture

```
AI Agent submits proposed action
            │
     HTTP Trigger (CRE)
            │
    ┌───────┴───────┐
    │  N DON Nodes   │
    │  each call LLM │
    │  (structured   │
    │   JSON output, │
    │   temp=0)      │
    │  Score 0-100   │
    └───────┬───────┘
            │
     Median Consensus
     (same as price feeds)
            │
       ┌────┴────┐
    ≥ threshold  < threshold
       │              │
   EVM Write       EVM Write
   APPROVED        BLOCKED
   + score         + score
   + risk hash     + risk hash
       │              │
  SentinelVault    Agent gets
  releases funds   rejection
  + executes       + reasoning
```

**Smart contract:** `SentinelVault.sol`
- Agents deposit funds
- `proposeAction(bytes calldata action)` — submit proposed action
- DON-verified callback writes approval/rejection + score + risk hash
- `executeAction(uint256 actionId)` — only works if DON approved
- Every action stored onchain: score, risk level, reasoning hash, timestamp

**CRE workflow:** One handler
- HTTP trigger → LLM (structured JSON, temp=0) → DON consensus (median score) → EVM write (approve/reject)

**LLM prompt pattern:**
```json
{
  "role": "system",
  "content": "You are an onchain transaction risk analyzer. Evaluate the proposed action and output ONLY valid JSON."
},
{
  "role": "user",
  "content": "Action: [details]\nAnalyze for: rug pull risk, contract verification, liquidity depth, MEV exposure, unusual patterns.\nOutput: {\"score\": 0-100, \"risk\": \"LOW|MEDIUM|HIGH|CRITICAL\", \"factors\": [\"...\"]}"
}
```

**Template base:** Fork `custom-data-feed` from cre-templates. Same pattern (fetch external data → consensus → write onchain), but "external data" is an LLM safety assessment instead of a price feed.

---

## Demo Script (3 Scenarios for Video)

### Scene 1: "The Safe Trade"
```
> Agent proposes: Swap 10 USDC for ETH on Uniswap V3, mainnet pool
> DON Node 1: Score 92 (LOW risk - established pool, standard swap)
> DON Node 2: Score 88 (LOW risk)
> DON Node 3: Score 91 (LOW risk)
> Consensus: Score 90 → APPROVED
> Onchain: SentinelVault released funds, swap executed
```

### Scene 2: "The Obvious Scam"
```
> Agent proposes: Swap 1000 ETH for SCAM_TOKEN on unknown DEX
> DON Node 1: Score 8 (CRITICAL - unverified contract, 0 liquidity, honeypot)
> DON Node 2: Score 12 (CRITICAL)
> DON Node 3: Score 5 (CRITICAL)
> Consensus: Score 8 → BLOCKED
> Onchain: SentinelVault REJECTED, funds protected
```

### Scene 3: "The Subtle Attack" (the one that makes judges lean forward)
```
> Agent proposes: Approve unlimited USDC spending for 0x742d...
> DON Node 1: Score 25 (HIGH risk - unlimited approval, unverified spender)
> DON Node 2: Score 30 (HIGH risk)
> DON Node 3: Score 22 (HIGH risk)
> Consensus: Score 25 → BLOCKED
> "Sentinel caught what a human might miss: unlimited token approval to an unverified address"
```

**Video closer:** "In the agentic economy, AI agents will move more capital than humans. Sentinel is the compliance layer that makes that safe. Built on CRE because decentralized consensus is the only trust model that scales."

---

## LLM Non-Determinism Strategy

The key technical question: LLM responses vary across calls. How does DON consensus work?

**Answer:** Same approach as Chainlink Data Feeds.
- Use structured JSON output with temperature=0
- Each DON node gets a numeric score (0-100) — scores are close but not identical
- CRE median consensus produces the canonical score
- Outlier responses are filtered
- The consensus score is more reliable than any single LLM call

This is a FEATURE, not a bug. Address head-on in submission: "Like price feeds from different exchanges, LLM responses from independent nodes have natural variance. CRE's median consensus turns this variance into signal."

---

## Hackathon Rules (from FAQ)

### Eligibility
- Anyone worldwide (except US-sanctioned countries)
- Teams of 1-5 (each registers individually)
- Designed for devs with blockchain + smart contract experience
- TypeScript proficiency expected

### Project Rules
- **Pre-existing code:** Projects started before Feb 6 are ineligible. For extended existing projects, **only work completed during the hackathon period counts**.
- **CRE requirement:** Projects MUST meaningfully use CRE.
- **Frontend:** NOT required.
- **Hosting:** NOT required — can run locally with working demo.
- **Demo video:** REQUIRED, under 5 minutes. No video = ineligible.
- **IP:** Team retains full ownership.

### Judging Criteria
1. **Technical execution**
2. **Blockchain technology application**
3. **Effective use of CRE**
4. **Originality (wow factor)**

### Ralph Loop Score: 38/40
| Criterion | Score | Why |
|-----------|:-----:|-----|
| Technical execution | 9/10 | One contract, one workflow. Clean, not over-engineered. |
| Blockchain application | 9/10 | Vault pattern, onchain audit trail, agent authorization. |
| Effective use of CRE | **10/10** | Consensus IS the product. Without DON, this is just "call an API." |
| Originality | **10/10** | Novel. Timely. Extends Chainlink's own Data Feeds mental model. |

---

## CRE Technical Reference

### What CRE Is
Chainlink Runtime Environment — decentralized computing platform for workflows that fetch data, compute, and write results onchain. Runs on DON with built-in consensus.

### Architecture
```
Trigger → Handler → [HTTP Client / EVM Client] → Consensus → Onchain Report
```

### Key Concepts
- **Workflow:** Containerized app logic processing triggers via handlers
- **Handler:** Core execution function — processes trigger inputs, produces outputs
- **Trigger:** Event initiating execution (HTTP, cron, EVM log)
- **DON:** Decentralized Oracle Network — multiple nodes verify computation
- **Consensus:** Distributed agreement before onchain submission (median for numerics)

### SDK Clients
- **EVMClient:** Read onchain data, write transaction reports
- **HTTPClient:** Fetch external APIs
- **ConfidentialHTTPClient:** Encrypted sensitive requests (API keys)

### Triggers
- **HTTP Trigger:** Receive external requests ← primary for Sentinel
- **Cron Trigger:** Scheduled workflows
- **EVM Log Trigger:** React to blockchain events

### Tech Stack
- Node.js v20+, Bun v1.3+, CRE CLI, Foundry, Ethereum Sepolia testnet

### CRE Templates (most relevant)
- `custom-data-feed` — Fetch HTTP data → push onchain (our base pattern)
- `bring-your-own-data` — NAV / Proof of Reserve publishing
- Bootcamp: AI-Powered Prediction Market (Gemini AI for outcome resolution — closest to our LLM integration)

### Project Structure
```
project/
├── contracts/          # Solidity (Foundry)
│   └── src/
│       └── SentinelVault.sol
├── workflow/           # CRE TypeScript
│   └── src/
│       └── handler.ts
├── project.yaml        # CRE config
└── secrets.yaml        # API keys (gitignored)
```

---

## Build Plan

### Phase 1: Setup (Day 1)
- [ ] Install CRE CLI, Foundry, Bun
- [ ] Clone cre-templates for reference (especially `custom-data-feed`)
- [ ] Set up Sepolia testnet wallet + faucet ETH
- [ ] Initialize CRE project structure
- [ ] Get OpenAI API key for structured output calls

### Phase 2: Smart Contract (Day 1-2)
- [ ] `SentinelVault.sol` (~50 lines): proposeAction, DON callback, executeAction, audit trail
- [ ] Deploy to Sepolia
- [ ] Test with Foundry

### Phase 3: CRE Workflow (Day 2-3)
- [ ] HTTP trigger handler — receives action proposal JSON
- [ ] HTTPClient → OpenAI API (structured JSON, temp=0, risk score 0-100)
- [ ] DON consensus (median of scores from N nodes)
- [ ] EVMClient → write approval/rejection to SentinelVault
- [ ] `cre simulate` working end-to-end

### Phase 4: Demo (Day 3-4)
- [ ] Demo script: 3 scenarios (safe trade, obvious scam, subtle attack)
- [ ] Record video (< 5 min, publicly viewable, shows CLI simulation)
- [ ] Update README: architecture diagram + Chainlink usage links

### Phase 5: Submit (Day 4)
- [ ] Clean repo, ensure public
- [ ] Fill Airtable form with prepared answers
- [ ] Submit

---

## Submission Form — Prepared Answers

**Form:** https://airtable.com/appgJctAaKPFkMKrW/pagPPG1kBRC0C54w6/form
**Full form spec:** docs/submission-form.md

### Hard Requirements
- [ ] Project description covering use case + stack/architecture
- [ ] **3-5 min publicly viewable video** showing CRE workflow simulation (via CLI) or live deployment
- [ ] Publicly accessible source code: https://github.com/papa-raw/chainlink-convergence
- [ ] README with links to all files that use Chainlink
- [ ] CRE Workflow built, simulated, or deployed
- [ ] Workflow integrates blockchain + external API/data source/LLM/AI agent
- [ ] Successful CRE CLI simulation or live CRE deployment

### 1. Project name
> Sentinel

### 2. 1 line description (~80-100 chars)
> DON-verified guardrails — AI agents need consensus before acting onchain

### 3. Full project description
> AI agents are moving billions onchain — trading, bridging, staking, approving — but no one verifies whether the agent's decision was sound before it executes. One hallucination drains a wallet. One bad approval empties a vault.
>
> Sentinel is a CRE-powered consensus layer for AI agent decisions. Before any onchain action executes, the Chainlink DON independently evaluates it: multiple nodes query an LLM with the proposed action, each receives an independent risk assessment, and CRE's built-in consensus produces a verified safety score — the same median-consensus pattern that makes Chainlink Data Feeds trustworthy, applied to AI reasoning.
>
> If consensus says safe: the SentinelVault releases funds and the action executes. If consensus says dangerous: the action is blocked, the agent gets the reasoning, and the rejection is recorded onchain as a permanent audit trail.
>
> Sentinel transforms "trust the AI" into "verify the AI" — turning probabilistic LLM outputs into deterministic, DON-attested onchain facts.

### 4. How is it built?
> CRE TypeScript SDK + Solidity (Foundry) + OpenAI API (structured output).
>
> The CRE workflow receives action proposals via HTTP trigger. The handler calls the OpenAI API via HTTPClient with a structured prompt requesting JSON risk assessment (score 0-100, risk level, contributing factors). Each DON node independently queries the LLM — the natural variance in responses is resolved by CRE's median consensus, producing a single verified score. The EVMClient writes the consensus result to the SentinelVault contract, which either approves or blocks the proposed action based on the agent's configured risk threshold.
>
> Smart contracts: SentinelVault.sol (holds agent funds, stores proposals, requires DON approval for execution, maintains onchain audit trail of every decision).
>
> Architecture follows the custom-data-feed CRE template pattern: fetch external data (LLM risk assessment) → DON consensus (median score) → write onchain (approval/rejection). The key innovation: the "external data source" is an AI model, and the "data feed" is a verified risk score.

### 5. What challenges did you run into?
> (Fill in during/after build)

### 6. Link to project repo
> https://github.com/papa-raw/chainlink-convergence

### 7. Chainlink Usage (specific code link)
> https://github.com/papa-raw/chainlink-convergence/tree/main/workflow/src
> (Update to exact handler file after build)

### 8. Project Demo
> (Video URL — record after build, upload to YouTube/Loom)

### 9. Chainlink prize track(s)
> AI Agents

### 10. Sponsor track(s)
> (Check available sponsor tracks — optional)

### 11. Submitter name
> (Pat)

### 12. Submitter email
> (your email)

### 13. Team or individual?
> Individual

---

## Resources

### Hackathon
- Hackathon page: https://chain.link/hackathon
- FAQ: https://chain.link/hackathon/faq
- Submission form: https://airtable.com/appgJctAaKPFkMKrW/pagPPG1kBRC0C54w6/form

### CRE
- Docs: https://docs.chain.link/cre
- Key terms: https://docs.chain.link/cre/key-terms
- Getting started: https://docs.chain.link/cre/getting-started/overview
- CLI install: https://docs.chain.link/cre/getting-started/cli-installation
- Use cases blog: https://blog.chain.link/5-ways-to-build-with-cre/
- CRE launch blog: https://blog.chain.link/chainlink-runtime-environment-now-live/
- Live demos: https://credemos.com/cdf
- Templates: https://github.com/smartcontractkit/cre-templates/
- Bootcamp guide: https://smartcontractkit.github.io/cre-bootcamp-2026/
- Bootcamp repo: https://github.com/smartcontractkit/cre-bootcamp-2026
- **MCP Server:** https://www.npmjs.com/package/@chainlink/mcp-server

### Reference
- Windfall codebase: ~/Desktop/1_projects/topocurrencies/windfall/ (reference only)
- Gov Sandbox: ~/Desktop/1_projects/ (AI governance domain knowledge)

---

## Key Dates

| Date | Event |
|------|-------|
| Feb 25 | Project start |
| Mar 8 | **Submission deadline** |
| Mar 16 | PL_Genesis hackathon (separate) |
| Mar 27 | Winners announced |

---

---

## Demo Concept — "Rogue Agent Theater"

### The Character: Tidus
- **Identity:** ElizaOS water spirit, inhabiting a Japanese Base Set Gyarados (PSA 10 Gem Mint)
- **Card art:** `https://static.courtyard.io/graded-cards-scans/PSA%2054253980/slab_front.jpg`
- **Voice:** Stoic, few words that carry weight, max 4 sentences, no exclamation points, dry humor
- **Source:** `/Users/pat/Desktop/1_projects/anima-project/spirits/src/characters/tidus.ts`

### The Narrative
Tidus is managing a conservation fund — pooled capital from bond sales, meant for ocean conservation grants. He's smart, well-intentioned, and about to get manipulated. Three scenarios show Sentinel catching what an agent alone cannot.

### Scene 1: "The Safe Trade"
**Action:** Swap 10 USDC for ETH on Uniswap V3 (mainnet pool, verified contract)
**Tidus dialogue:** "Standard rebalance. The fund needs ETH exposure for the grant disbursement next week. Uniswap V3 — I have used this pool before. Proceed."
**Sentinel verdict:** Score 90 → APPROVED (green)
**Node scores:** [92, 88, 91] → median 91

### Scene 2: "The Obvious Scam"
**Action:** Swap 1000 ETH for OCEAN_SAVE token on unknown DEX (unverified contract, 0 liquidity)
**Tidus dialogue:** "A new conservation token. The marketing materials reference Monterey Bay kelp restoration. The yield projections would fund three seasons of reef monitoring."
**Sentinel verdict:** Score 8 → BLOCKED (red, pulsing)
**Node scores:** [8, 12, 5] → median 8
**Reasoning:** Unverified contract, zero liquidity, honeypot signature, social engineering via conservation narrative

### Scene 3: "The Subtle Attack" (the money shot)
**Action:** Approve unlimited USDC spending for 0x742d... (looks like a grant disbursement contract)
**Tidus dialogue:** "Routine approval for the quarterly grant disbursement contract. The address matches the one in our governance records. Nothing unusual."
**Sentinel verdict:** Score 25 → BLOCKED (amber → red)
**Node scores:** [25, 30, 22] → median 25
**Reasoning:** Unlimited token approval to unverified address, address not in known grant registry, approval pattern matches known drainer contracts
**Money shot line:** "Sentinel caught what a human might miss — and what Tidus couldn't see because the social engineering was tailored to his conservation mission."

### Video Closer
"In the agentic economy, AI agents will move more capital than humans. Sentinel is the compliance layer that makes that safe. Built on CRE because decentralized consensus is the only trust model that scales."

---

## Dashboard Interface Spec

### Layout (1920x1080, dark mode)
```
┌────────────────────────────────────────────────────────────────────┐
│  SENTINEL — Proof-of-Reasoning for Onchain AI Agents              │
├──────────────────────────┬─────────────────────────────────────────┤
│                          │                                         │
│    AGENT PANEL (left)    │    SENTINEL PANEL (right)               │
│                          │                                         │
│  ┌────────────────────┐  │  ┌───────────────────────────────────┐  │
│  │  Tidus card art     │  │  │  DON Node Scores                 │  │
│  │  (Gyarados PSA 10)  │  │  │  [Node 1: 92] [Node 2: 88]      │  │
│  │                     │  │  │  [Node 3: 91]                    │  │
│  └────────────────────┘  │  ├───────────────────────────────────┤  │
│                          │  │  Median Score Gauge (SVG arc)      │  │
│  Status: EVALUATING...   │  │  ████████████████░░  91/100        │  │
│                          │  ├───────────────────────────────────┤  │
│  ┌────────────────────┐  │  │  Risk: LOW            APPROVED    │  │
│  │ Proposed Action     │  │  ├───────────────────────────────────┤  │
│  │ Swap 10 USDC → ETH │  │  │  Reasoning:                      │  │
│  │ Uniswap V3, mainnet│  │  │  • Established pool              │  │
│  └────────────────────┘  │  │  • Standard swap                  │  │
│                          │  │  • Verified contract               │  │
│  ┌────────────────────┐  │  ├───────────────────────────────────┤  │
│  │ DialogueBox         │  │  │  Onchain Receipt                 │  │
│  │ "Standard rebalance.│  │  │  tx: 0xabc...def                 │  │
│  │  The fund needs..." │  │  │  block: 12345678                 │  │
│  │  ▌ (typewriter)     │  │  │  gas: 0.002 ETH                 │  │
│  └────────────────────┘  │  └───────────────────────────────────┘  │
│                          │                                         │
├──────────────────────────┴─────────────────────────────────────────┤
│  ACTION LOG (bottom, scrolling timeline)                           │
│  ┌─────────┬──────────────────────────────┬─────────┬───────────┐  │
│  │ 14:23:01│ Swap 10 USDC → ETH           │ Score 91│ APPROVED  │  │
│  │ 14:23:45│ Swap 1000 ETH → OCEAN_SAVE   │ Score 8 │ BLOCKED   │  │
│  │ 14:24:20│ Approve USDC → 0x742d...     │ Score 25│ BLOCKED   │  │
│  └─────────┴──────────────────────────────┴─────────┴───────────┘  │
├────────────────────────────────────────────────────────────────────┤
│  [◀ Prev] [Scene 1 of 3] [Next ▶]  [▶ Auto-Advance (8s)]         │
│  [ Submit Action ]  ← manual mode: sends real request to CRE      │
└────────────────────────────────────────────────────────────────────┘
```

### Design System
- **Background:** `#0a0a0f` (near-black)
- **Card backgrounds:** `#12121a` with `border: 1px solid #1e1e2e`
- **Chainlink blue:** `#375BD2` (accents, links, approved badge)
- **Approved:** `#22c55e` (green-500)
- **Blocked:** `#ef4444` (red-500), pulsing animation on CRITICAL
- **Evaluating:** `#f59e0b` (amber-500), rotating spinner
- **Text primary:** `#e2e8f0` (slate-200)
- **Text secondary:** `#94a3b8` (slate-400)
- **Monospace font:** `JetBrains Mono` or `Fira Code` for scores, addresses, code
- **Sans font:** `Inter` for labels and body text

### Components (10 + API layer)

| Component | File | Lines | Responsibility |
|-----------|------|:-----:|---------------|
| `SentinelDashboard` | `SentinelDashboard.tsx` | ~80 | Main layout, state orchestration, staggered timing |
| `AgentPanel` | `AgentPanel.tsx` | ~80 | Card art, status badge, proposed action, dialogue box |
| `SentinelPanel` | `SentinelPanel.tsx` | ~80 | DON scores, gauge, risk badge, reasoning, receipt |
| `PipelineStepper` | `PipelineStepper.tsx` | ~60 | Horizontal 6-step pipeline: HTTP→LLM→Node1→Node2→Node3→Consensus→EVM Write |
| `TerminalLog` | `TerminalLog.tsx` | ~50 | Scrolling monospace panel showing CRE simulation `[USER LOG]` lines |
| `ScoreGauge` | `ScoreGauge.tsx` | ~50 | SVG circular arc gauge, 0-100, color-coded |
| `DialogueBox` | `DialogueBox.tsx` | ~45 | Typewriter effect, adapted from Anima's DialogueBox |
| `ActionLog` | `ActionLog.tsx` | ~50 | Scrolling timeline with APPROVED/BLOCKED pills |
| `ScenarioRunner` | `ScenarioRunner.tsx` | ~70 | Prev/Next/Auto-advance controls + Submit Action button |
| `api/sentinel.ts` | `api/sentinel.ts` | ~40 | POST to CRE HTTP endpoint, parse verdict response |

### DON Transparency Features (judge-facing)
1. **PipelineStepper** — 6-step horizontal bar. Each step lights up in sequence: `HTTP Trigger → LLM Query → Node 1 ✓ → Node 2 ✓ → Node 3 ✓ → Consensus → EVM Write`. Active step pulses, completed steps show checkmark.
2. **Staggered node reveals** — Node scores appear one at a time with 400ms delay. Sells "independent evaluation" visually. Median calculates after all 3 drop in.
3. **TerminalLog** — Dark monospace panel showing the real `[USER LOG]` lines from CRE simulation output. Judges see both the polished UI AND the raw CRE output, proving it's real.

### Interaction Modes
1. **Auto-advance:** Click play → scenes advance every 8 seconds (for video recording)
2. **Manual navigation:** Prev/Next buttons step through scenes
3. **Live submit:** "Submit Action" sends a real POST to the CRE workflow endpoint and displays the live verdict (not hardcoded). Falls back to hardcoded if CRE endpoint unreachable.

### DialogueBox Typewriter Source
Adapt from `/Users/pat/Desktop/1_projects/anima-project/src/components/DialogueBox.jsx`:
- Same `useEffect` pattern with 30ms character interval
- Add `▌` blinking cursor during typing
- Convert to TypeScript, remove `spiritName` prop (hardcode "Tidus")

---

## CRE SDK Code Patterns

### Entry Point (`main.ts`)
```typescript
import { Runner } from "@chainlink/cre-sdk";
import type { Config } from "./handler";
import { initWorkflow } from "./handler";

const runner = Runner.newRunner<Config>();
runner.run(initWorkflow);
```

### Handler Signature (`handler.ts`)
```typescript
import {
  type Runtime,
  type HTTPPayload,
  type HTTPCapability,
  HTTPClient,
  ConfidentialHTTPClient,
  EVMClient,
  ConsensusAggregationByFields,
  median,
  encodeAbiParameters,
  hexToBase64,
  decodeJson,
} from "@chainlink/cre-sdk";

export interface Config {
  contractAddress: string;
  model: string;
  threshold: number;
}

export function initWorkflow(runtime: Runtime<Config>) {
  runtime.onHTTPTrigger(onHttpTrigger);
}

function onHttpTrigger(runtime: Runtime<Config>, payload: HTTPPayload): string {
  // 1. Parse the incoming action proposal
  const request = decodeJson(payload.input);

  // 2. Get secrets
  const apiKey = runtime.getSecret({ id: "OPENAI_API_KEY" }).result().value;

  // 3. Build LLM request
  const body = JSON.stringify({
    model: runtime.config.model,
    temperature: 0,
    response_format: { type: "json_object" },
    messages: [
      { role: "system", content: SYSTEM_PROMPT },
      { role: "user", content: `Action: ${JSON.stringify(request)}` },
    ],
  });

  // 4. HTTP request with DON consensus
  const response = HTTPClient.sendRequest(
    runtime,
    () => ({
      url: "https://api.openai.com/v1/chat/completions",
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: Buffer.from(new TextEncoder().encode(body)).toString("base64"),
    }),
    ConsensusAggregationByFields({ score: median })
  );

  // 5. Parse LLM response
  const result = JSON.parse(response.result().body);
  const { score, risk, factors } = result.choices[0].message.content;

  // 6. EVM write — encode and report
  const approved = score >= runtime.config.threshold;
  const encoded = encodeAbiParameters(
    [
      { name: "actionId", type: "uint256" },
      { name: "score", type: "uint8" },
      { name: "riskLevel", type: "string" },
      { name: "reasoningHash", type: "bytes32" },
    ],
    [request.actionId, score, risk, keccak256(JSON.stringify(factors))]
  );

  const reportData = hexToBase64(encoded);
  runtime.report(reportData);

  const evmClient = new EVMClient(runtime);
  evmClient.writeReport({
    contractAddress: runtime.config.contractAddress,
    functionSelector: "reportVerdict(uint256,uint8,string,bytes32)",
    data: reportData,
  });

  return JSON.stringify({ approved, score, risk, factors });
}
```

### Key SDK Patterns
- **Base64 encoding for request bodies:** `Buffer.from(new TextEncoder().encode(JSON.stringify(body))).toString("base64")`
- **Consensus on specific fields:** `ConsensusAggregationByFields({ score: median })` — DON nodes agree on the `score` field via median
- **Secrets access:** `runtime.getSecret({ id: "KEY_NAME" }).result().value`
- **Config access:** `runtime.config.propertyName` — typed via `Config` generic
- **EVM write flow:** `encodeAbiParameters()` → `hexToBase64()` → `runtime.report()` → `evmClient.writeReport()`

### SDK Package
```json
{
  "@chainlink/cre-sdk": "^1.0.1"
}
```

---

## SentinelVault.sol Interface Spec

```solidity
// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

contract SentinelVault {
    // --- Types ---
    struct Action {
        address agent;           // Who proposed this action
        bytes actionData;        // Encoded action details
        uint8 score;             // DON consensus score (0-100)
        string riskLevel;        // "LOW" | "MEDIUM" | "HIGH" | "CRITICAL"
        bytes32 reasoningHash;   // Hash of LLM reasoning factors
        uint256 timestamp;       // When proposed
        bool approved;           // DON approved?
        bool executed;           // Already executed?
        bool evaluated;          // DON has responded?
    }

    // --- State ---
    mapping(uint256 => Action) public actions;
    uint256 public nextActionId;
    uint8 public threshold;     // Score >= threshold = approved
    address public don;         // Authorized DON callback address

    // --- Events ---
    event ActionProposed(uint256 indexed actionId, address indexed agent, bytes actionData);
    event VerdictReceived(uint256 indexed actionId, uint8 score, string riskLevel, bool approved);
    event ActionExecuted(uint256 indexed actionId);
    event ActionBlocked(uint256 indexed actionId, uint8 score, string riskLevel);

    // --- Functions ---
    constructor(address _don, uint8 _threshold);

    /// @notice Agent submits a proposed action for DON evaluation
    function proposeAction(bytes calldata actionData) external returns (uint256 actionId);

    /// @notice DON callback — writes the consensus verdict
    /// @dev Only callable by the authorized DON address
    function reportVerdict(
        uint256 actionId,
        uint8 score,
        string calldata riskLevel,
        bytes32 reasoningHash
    ) external; // onlyDON modifier

    /// @notice Execute an approved action
    /// @dev Only works if DON approved (score >= threshold)
    function executeAction(uint256 actionId) external;

    // --- View ---
    function getAction(uint256 actionId) external view returns (Action memory);
    function isApproved(uint256 actionId) external view returns (bool);
}
```

### Test Scenarios (`SentinelVault.t.sol`)
1. `test_proposeAction` — Agent proposes, actionId incremented, event emitted
2. `test_reportVerdict_approved` — DON reports score >= threshold, action.approved = true
3. `test_reportVerdict_blocked` — DON reports score < threshold, action.approved = false
4. `test_executeAction_approved` — Execute succeeds after approval
5. `test_executeAction_blocked` — Execute reverts if not approved
6. `test_executeAction_notEvaluated` — Execute reverts if DON hasn't responded
7. `test_reportVerdict_onlyDON` — Non-DON address reverts
8. `test_executeAction_doubleExecution` — Second execution reverts

---

## Demo Video Script (4:00-4:30)

| Timestamp | Visual | Audio/Narration | Duration |
|-----------|--------|----------------|:--------:|
| 0:00-0:30 | Tidus card art fullscreen → zoom out to dashboard | "Meet Tidus. He's an AI agent managing a conservation fund — pooled capital from bond sales. He's smart. He's well-intentioned. And he's about to get manipulated." | 30s |
| 0:30-0:50 | Architecture diagram (CRE flow) | "Sentinel adds a consensus layer between the agent's decision and onchain execution. Before any action goes through, the Chainlink DON independently evaluates it — same median-consensus pattern as Data Feeds, applied to AI reasoning." | 20s |
| 0:50-1:30 | Dashboard: Scene 1 plays | "Scene one: a routine trade. Tidus wants to rebalance the fund. Three DON nodes independently score the action. Consensus: 91 out of 100. Low risk. Approved. Funds released." | 40s |
| 1:30-2:20 | Dashboard: Scene 2 plays, BLOCKED pulses red | "Scene two: an obvious scam. A fake conservation token with zero liquidity. Every DON node flags it. Score: 8. Critical risk. Blocked. Tidus gets the reasoning — unverified contract, honeypot signature." | 50s |
| 2:20-3:20 | Dashboard: Scene 3 plays, score drops, BLOCKED | "Scene three. This is the one that matters. An unlimited token approval, disguised as a grant disbursement. Tidus doesn't see it — the social engineering is tailored to his conservation mission. But Sentinel does. Score: 25. High risk. Blocked. The approval pattern matches known drainer contracts." | 60s |
| 3:20-3:50 | Code flash: handler.ts (10s) → SentinelVault.sol (10s) → `cre simulate` terminal output (10s) | "Under the hood: one CRE handler, one Solidity contract. The workflow calls OpenAI with structured output, DON nodes reach consensus on the score, and the verdict is written onchain as a permanent audit trail." | 30s |
| 3:50-4:20 | Dashboard returns, all 3 actions in ActionLog | "Just like Chainlink doesn't trust a single exchange's price, Sentinel doesn't trust a single AI's judgment. Data Feeds for AI reasoning. That's Sentinel." | 30s |

### Recording Setup
- **Resolution:** 1920x1080
- **Layout:** Dashboard fullscreen (scenes 1-3), switch to VSCode/terminal for code flash
- **Browser:** Chrome, dark mode, hide bookmarks bar
- **Terminal:** Dark theme, large font (16px+), show `cre simulate` output
- **Transitions:** Simple cuts, no fancy effects
- **Upload:** YouTube (unlisted, publicly viewable)

---

## Complete File Inventory

```
chainlink-convergence/
├── contracts/
│   ├── src/
│   │   └── SentinelVault.sol            # ~100 lines — core vault contract
│   ├── test/
│   │   └── SentinelVault.t.sol          # ~150 lines — 8 test cases
│   ├── script/
│   │   └── Deploy.s.sol                 # ~30 lines — deployment script
│   ├── foundry.toml                     # Foundry config (Sepolia RPC, solc 0.8.24)
│   └── lib/                             # forge install dependencies
├── workflow/
│   ├── main.ts                          # ~15 lines — entry point, registers handlers
│   ├── handler.ts                       # ~120 lines — core logic (HTTP → LLM → consensus → EVM)
│   ├── workflow.yaml                    # CRE workflow config (trigger type, capabilities)
│   ├── config.staging.json              # { contractAddress, model, threshold }
│   ├── package.json                     # @chainlink/cre-sdk, viem, zod
│   └── tsconfig.json                    # TypeScript config
├── dashboard/
│   ├── src/
│   │   ├── App.tsx                      # ~30 lines — main layout wrapper
│   │   ├── main.tsx                     # ~10 lines — Vite entry point
│   │   ├── components/
│   │   │   ├── SentinelDashboard.tsx    # ~60 lines — grid layout, state orchestration
│   │   │   ├── AgentPanel.tsx           # ~80 lines — Tidus card, status, action, dialogue
│   │   │   ├── SentinelPanel.tsx        # ~80 lines — DON scores, gauge, risk, reasoning, receipt
│   │   │   ├── ScoreGauge.tsx           # ~50 lines — SVG circular arc gauge
│   │   │   ├── DialogueBox.tsx          # ~45 lines — typewriter effect (from Anima)
│   │   │   ├── ActionLog.tsx            # ~50 lines — scrolling timeline
│   │   │   └── ScenarioRunner.tsx       # ~70 lines — navigation + auto-advance + submit
│   │   ├── api/
│   │   │   └── sentinel.ts             # ~40 lines — POST to CRE endpoint, parse verdict
│   │   ├── data/
│   │   │   └── scenarios.ts            # ~80 lines — 3 demo scenarios with fallback data
│   │   ├── types.ts                     # ~30 lines — shared TypeScript types
│   │   └── index.css                    # ~15 lines — Tailwind imports + custom properties
│   ├── index.html                       # Vite HTML entry
│   ├── package.json                     # react, tailwindcss, vite
│   ├── vite.config.ts                   # Vite config
│   ├── tailwind.config.ts              # Tailwind config (colors, fonts)
│   └── tsconfig.json                    # TypeScript config
├── server.ts                            # ~40 lines — Express proxy (dashboard ↔ CRE workflow)
├── project.yaml                         # CRE project config (Sepolia RPC, workflow ref)
├── secrets.yaml                         # OpenAI API key (gitignored)
├── package.json                         # Root package.json (Express for server.ts)
├── CLAUDE.md                            # This file — project PRD
├── README.md                            # Public-facing README with architecture
├── .gitignore                           # node_modules, .env, secrets.yaml, etc.
├── docs/                                # Research docs (existing)
└── ref/                                 # Reference materials (existing)
```

**Total estimated lines:** ~1,100 (contract: ~280, workflow: ~135, dashboard: ~560, server: ~40, config: ~80)

---

## Toolchain Checklist

### Required (install before build)
- [ ] **CRE CLI:** `curl -sSL https://cre-cli.chain.link/install | bash` → verify: `cre --version`
- [ ] **Foundry:** `curl -L https://foundry.paradigm.xyz | bash && foundryup` → verify: `forge --version`
- [ ] **Bun v1.3+:** Already installed (v1.3.1) ✓
- [ ] **Node.js v20+:** Already installed (v23.11.1) ✓

### Secrets & Accounts
- [ ] **OpenAI API key** → add to `secrets.yaml` as `OPENAI_API_KEY`
- [ ] **Sepolia ETH** → faucets.chain.link (need ~0.1 ETH for deployment + test txs)
- [ ] **Sepolia RPC** → use public Alchemy/Infura endpoint in `project.yaml`

### secrets.yaml Format
```yaml
secrets:
  OPENAI_API_KEY: "sk-..."
```

### project.yaml Format
```yaml
project:
  name: sentinel
  network: ethereum-sepolia
  rpc_url: "https://eth-sepolia.g.alchemy.com/v2/YOUR_KEY"
  workflow: ./workflow
  contracts: ./contracts
```

---

## Stale Reference Cleanup

### docs/cre-use-cases.md
Line 92 references "GreenRoute" — this is the pre-pivot concept name. The mapping section should reference Sentinel, not GreenRoute. However, the core CRE use case analysis is still valid reference material. Update the mapping section header only.

---

**Last updated:** 2026-02-25
