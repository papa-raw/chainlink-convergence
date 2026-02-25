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

**Last updated:** 2026-02-25
