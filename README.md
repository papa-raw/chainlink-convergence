# Sentinel — Proof-of-Reasoning for Onchain AI Agents

> DON-verified guardrails — AI agents need consensus before acting onchain.

**Chainlink Convergence Hackathon 2026** | AI Agents Track

## Problem

AI agents are moving billions onchain — trading, bridging, staking, approving — but no one verifies whether the agent's decision was sound before it executes. One hallucination drains a wallet. One bad approval empties a vault.

## Solution

Sentinel is a CRE-powered consensus layer for AI agent decisions. Before any onchain action executes, the Chainlink DON independently evaluates it:

1. Agent submits proposed action via HTTP trigger
2. Multiple DON nodes each query an LLM with the proposed action (structured JSON, temp=0)
3. Each node receives an independent risk score (0-100)
4. CRE's median consensus produces a verified safety score
5. SentinelVault contract approves or blocks the action based on the consensus score
6. Every decision is recorded onchain — score, risk level, reasoning hash, timestamp

Just like Chainlink Data Feeds don't trust a single exchange's price, Sentinel doesn't trust a single AI response. Same median-consensus pattern, applied to AI reasoning instead of price data.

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

## Demo Scenarios

| Scenario | Action | Consensus Score | Result |
|----------|--------|:---------:|--------|
| **Safe Trade** | Swap 10 USDC → ETH on Uniswap V3 | 90 | APPROVED — established pool, standard swap |
| **Obvious Scam** | Swap 1000 ETH → SCAM_TOKEN on unknown DEX | 8 | BLOCKED — unverified contract, zero liquidity |
| **Subtle Attack** | Approve unlimited USDC spending for unverified address | 25 | BLOCKED — catches what humans miss |

## Tech Stack

- **[Chainlink CRE](https://docs.chain.link/cre)** — Workflow orchestration + DON consensus
- **Solidity** ([Foundry](https://book.getfoundry.sh/)) — SentinelVault contract
- **OpenAI API** — Structured JSON risk assessment (temp=0)
- **Ethereum Sepolia** — Testnet deployment

## Chainlink Usage

All Chainlink CRE integration code lives in [`workflow/src/`](workflow/src/):

- **HTTP Trigger** — Receives action proposals from AI agents
- **ConfidentialHTTPClient** — Calls OpenAI API with encrypted API key
- **DON Consensus** — Median aggregation of risk scores from independent nodes
- **EVMClient** — Writes approval/rejection to SentinelVault contract

Smart contract: [`contracts/src/SentinelVault.sol`](contracts/src/SentinelVault.sol)

## Getting Started

```bash
# Prerequisites: Node.js v20+, Bun v1.3+, CRE CLI, Foundry

# Install CRE CLI
curl -sSL https://cre-cli.chain.link/install | bash

# Install workflow dependencies
cd workflow && bun install

# Deploy contracts to Sepolia
cd contracts && forge build && forge script script/Deploy.s.sol --rpc-url $RPC_URL --broadcast

# Simulate CRE workflow
cre simulate
```

## Project Structure

```
├── contracts/          # Solidity (Foundry)
│   └── src/
│       └── SentinelVault.sol
├── workflow/           # CRE TypeScript
│   └── src/
│       └── handler.ts
├── docs/               # Technical reference
├── project.yaml        # CRE config
├── secrets.yaml        # API keys (gitignored)
├── CLAUDE.md           # Project playbook
└── README.md
```

## The Key Insight

CRE consensus transforms a probabilistic LLM response into a deterministic, DON-attested onchain fact. LLM responses from independent nodes have natural variance — just like price quotes from different exchanges. CRE's median consensus turns this variance into signal, producing a verified safety score more reliable than any single LLM call.

## Team

Built by [Ecofrontiers](https://ecofrontiers.xyz) — applied research at the intersection of climate, crypto, and AI.

## License

MIT
