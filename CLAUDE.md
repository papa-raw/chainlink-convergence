# Chainlink Convergence Hackathon

## Project: Carbon-Aware AI Inference Router (CRE-Powered)

**Hackathon:** Chainlink Convergence — https://chain.link/hackathon
**Track:** AI Agents
**Deadline:** March 8, 2026 (submission) → March 27, 2026 (winners announced)
**Repo:** https://github.com/papa-raw/chainlink-convergence
**Submission form:** https://airtable.com/appgJctAaKPFkMKrW/pagPPG1kBRC0C54w6/form

---

## Concept

Use Chainlink CRE to build a carbon-aware AI inference routing workflow that:
1. **Fetches** real-time energy/carbon intensity data via CRE HTTP capability
2. **Reads** onchain provider registry (availability, pricing, green scores)
3. **Routes** inference requests to the greenest/cheapest provider using CRE workflow logic
4. **Attests** routing decisions onchain with verifiable Chainlink DON consensus
5. **Settles** payments via x402 USDC on Base

**Core insight:** CRE's built-in consensus means every routing decision is verified by multiple Chainlink nodes before being reported onchain. This transforms "trust us, we routed green" into "the Chainlink DON verified the carbon data and routing decision."

---

## Reusable Components (from Windfall)

| Component | Source | Reuse Level |
|-----------|--------|-------------|
| OpenAI-compatible LLM routing | Windfall | Core logic — adapt to CRE workflow |
| Carbon-aware compute selection | Windfall | Route selection algorithm |
| x402 USDC payments on Base | Windfall | Payment settlement |
| EAS onchain attestations | Windfall | Replace/complement with CRE DON consensus |
| Provider registry | Windfall | Adapt to onchain registry (Solidity) |

**New pieces to build:**
- CRE workflow (TypeScript) — the orchestration layer
- Solidity contract — provider registry + routing result storage
- CRE triggers — HTTP trigger for inference requests, possibly cron for carbon data refresh

---

## Hackathon Rules (from FAQ)

### Eligibility
- Anyone worldwide (except US-sanctioned countries)
- Teams of 1-5 (each member registers individually)
- Designed for devs with blockchain + smart contract experience
- TypeScript proficiency expected

### Project Rules
- **Pre-existing code:** Projects started before Feb 6 are ineligible. For extended existing projects, **only work completed during the hackathon period counts** (including onchain components).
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

### Prize
- $120K+ total pool
- KYC required for prize distribution

### Pre-existing Code Interpretation
Windfall code exists pre-hackathon. Strategy:
- The CRE workflow, Solidity contracts, and onchain integration are ALL new (built during hackathon period)
- Windfall's routing logic INSPIRES the CRE workflow but doesn't copy-paste
- The "new work" is: CRE orchestration + onchain provider registry + DON-verified routing attestations
- This is a new project that extends ideas from an existing codebase — common and accepted in hackathons

---

## CRE Technical Reference

### What CRE Is
Chainlink Runtime Environment — a decentralized computing platform for building workflows that fetch data, compute, and write results onchain. Runs on Chainlink's Decentralized Oracle Network (DON) with built-in consensus.

### Architecture
```
Trigger → Handler → [HTTP Client / EVM Client] → Consensus → Onchain Report
```

### Key Concepts
- **Workflow:** Containerized application logic that processes triggers and executes handlers
- **Handler:** Core execution function — processes trigger inputs, produces outputs
- **Trigger:** Event that initiates execution (cron, HTTP request, EVM log)
- **Callback:** Async response mechanism
- **DON:** Decentralized Oracle Network — multiple nodes verify computation
- **Consensus:** Distributed agreement before onchain submission

### SDK Clients
- **EVMClient:** Read onchain data, write transaction reports
- **HTTPClient:** Fetch external APIs
- **ConfidentialHTTPClient:** Encrypted sensitive requests (for API keys)

### Triggers Available
- **HTTP Trigger:** Receive external requests (inference request comes in)
- **Cron Trigger:** Scheduled workflows (refresh carbon data periodically)
- **EVM Log Trigger:** React to blockchain events (provider registration events)

### SDKs
- TypeScript SDK (primary for this hackathon)
- Go SDK (alternative)

### Tech Stack Required
- Node.js v20+
- Bun v1.3+
- CRE CLI
- Foundry (Solidity compilation + deployment)
- Ethereum Sepolia testnet (for development)

### CRE Documentation
- Main docs: https://docs.chain.link/cre
- Key terms: https://docs.chain.link/cre/key-terms
- Getting started: https://docs.chain.link/cre/getting-started/overview
- CLI install: https://docs.chain.link/cre/getting-started/cli-installation
- Templates: https://github.com/smartcontractkit/cre-templates/
- Bootcamp: https://smartcontractkit.github.io/cre-bootcamp-2026/
- Bootcamp repo: https://github.com/smartcontractkit/cre-bootcamp-2026

### CRE Templates Reference
Repository: https://github.com/smartcontractkit/cre-templates/

**Building Blocks (single concepts):**
- `kv-store` — S3 read/write with SigV4 + CRE secrets + consensus
- `read-data-feeds` — Read Chainlink Data Feed decimals() and latestAnswer()

**Starter Templates (end-to-end):**
- `custom-data-feed` — Fetch HTTP data → push onchain (cron + secrets + bindings)
- `bring-your-own-data` — NAV and Proof of Reserve onchain publishing
- `multi-chain-token-manager` — Cross-chain token operations

**Bootcamp project:** AI-Powered Prediction Market
- HTTP trigger for market creation
- EVM Log trigger for settlement automation
- Gemini AI for outcome resolution
- Full workflow: create market → predict → settle via AI → claim

### Project Structure (from bootcamp)
```
project/
├── contracts/          # Solidity smart contracts
│   └── src/           # Contract source files
├── my-workflow/        # CRE workflow (TypeScript)
├── project.yaml        # CRE project configuration
└── secrets.yaml        # Runtime secrets (API keys, etc.)
```

---

## Build Plan

### Phase 1: Setup (Day 1)
- [ ] Install CRE CLI, Foundry, Bun
- [ ] Clone cre-templates for reference
- [ ] Set up Sepolia testnet wallet + faucet ETH
- [ ] Initialize CRE project structure

### Phase 2: Smart Contracts (Days 2-3)
- [ ] ProviderRegistry.sol — register AI inference providers with green scores
- [ ] RoutingResult.sol — store DON-verified routing decisions onchain
- [ ] Deploy to Sepolia

### Phase 3: CRE Workflow (Days 4-7)
- [ ] HTTP trigger — receives inference request (model, prompt, preferences)
- [ ] HTTP capability — fetch carbon intensity data from external API (ElectricityMaps or WattTime)
- [ ] EVM read — query provider registry for available providers + scores
- [ ] Handler logic — route to optimal provider (cost × carbon × latency)
- [ ] EVM write — store routing decision onchain with DON consensus
- [ ] Test full workflow locally

### Phase 4: Integration (Days 8-9)
- [ ] Wire up actual inference call through routed provider
- [ ] x402 payment settlement (if time permits)
- [ ] End-to-end demo flow

### Phase 5: Submission (Days 10-11)
- [ ] Record demo video (< 5 minutes)
- [ ] Write README with architecture diagram
- [ ] Clean up repo
- [ ] Submit via Airtable form

---

## Resources

### Hackathon
- Hackathon page: https://chain.link/hackathon
- FAQ: https://chain.link/hackathon/faq
- Submission form: https://airtable.com/appgJctAaKPFkMKrW/pagPPG1kBRC0C54w6/form

### CRE
- Docs: https://docs.chain.link/cre
- Templates: https://github.com/smartcontractkit/cre-templates/
- Bootcamp guide: https://smartcontractkit.github.io/cre-bootcamp-2026/
- Bootcamp repo: https://github.com/smartcontractkit/cre-bootcamp-2026

### Carbon Data APIs
- ElectricityMaps API: https://api.electricitymap.org/ (carbon intensity by zone)
- WattTime API: https://www.watttime.org/api-documentation/ (marginal emissions)
- Carbon Aware SDK: https://github.com/Green-Software-Foundation/carbon-aware-sdk

### Windfall Reference
- Windfall codebase: ~/Desktop/1_projects/topocurrencies/windfall/
- Routing logic, x402 payments, EAS attestations — reference only, don't copy

---

## Key Dates

| Date | Event |
|------|-------|
| Feb 25 | Project start (today) |
| Mar 8 | **Submission deadline** |
| Mar 16 | PL_Genesis hackathon (separate) |
| Mar 27 | Winners announced |

---

**Last updated:** 2026-02-25
