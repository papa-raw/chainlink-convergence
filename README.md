# Carbon-Aware AI Inference Router

> CRE-powered routing that verifiably sends AI inference to the greenest, cheapest provider — with Chainlink DON consensus proving every decision.

**Chainlink Convergence Hackathon 2026** | AI Agents Track

## Problem

AI inference is energy-intensive, but users have no way to verify that their workloads are routed to green compute providers. Claims of "sustainable AI" are unverifiable.

## Solution

A CRE workflow that:
1. Receives an inference request via HTTP trigger
2. Fetches real-time carbon intensity data from energy APIs
3. Reads an onchain provider registry (availability, pricing, carbon scores)
4. Routes to the optimal provider based on cost × carbon × latency
5. Reports the routing decision onchain with Chainlink DON consensus verification
6. Executes the inference and returns the result

Every routing decision is verified by the Chainlink DON — not "trust us," but "verify onchain."

## Architecture

```
Client Request
      │
      ▼
┌─────────────────────┐
│   HTTP Trigger       │  ← CRE receives inference request
└──────────┬──────────┘
           │
           ▼
┌─────────────────────┐     ┌──────────────────┐
│   CRE Handler        │────→│ HTTPClient        │
│   (routing logic)    │     │ → Carbon API      │
│                      │     │ → Provider status  │
│                      │     └──────────────────┘
│                      │     ┌──────────────────┐
│                      │────→│ EVMClient (read)  │
│                      │     │ → Provider registry│
│                      │     └──────────────────┘
└──────────┬──────────┘
           │
    DON Consensus
           │
           ▼
┌─────────────────────┐
│  EVMClient (write)   │  → Routing attestation onchain
└──────────┬──────────┘
           │
           ▼
┌─────────────────────┐
│  Inference execution │  → Route to selected provider
└──────────┬──────────┘
           │
           ▼
      Response
```

## Tech Stack

- **CRE** (TypeScript SDK) — Workflow orchestration + DON consensus
- **Solidity** (Foundry) — Provider registry + routing result contracts
- **Chainlink Data** — Carbon intensity oracle data
- **Base/Sepolia** — Target deployment chain

## Getting Started

```bash
# Prerequisites: Node.js v20+, Bun v1.3+, CRE CLI, Foundry

# Install dependencies
cd workflows && bun install

# Deploy contracts
cd contracts && forge build && forge script script/Deploy.s.sol --rpc-url $RPC_URL --broadcast

# Run CRE workflow locally
cre simulate
```

## Project Structure

```
├── contracts/          # Solidity: ProviderRegistry, RoutingResult
├── workflows/          # CRE TypeScript workflow
├── docs/               # Technical reference
├── CLAUDE.md           # Project playbook
└── README.md
```

## Built With

- [Chainlink CRE](https://docs.chain.link/cre) — Decentralized workflow execution
- [Foundry](https://book.getfoundry.sh/) — Solidity development
- Carbon intensity data via ElectricityMaps / WattTime APIs

## Team

Built by [Ecofrontiers](https://ecofrontiers.xyz) — applied research at the intersection of climate, crypto, and AI.

## License

MIT
