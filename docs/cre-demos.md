# CRE Demos — credemos.com

Source: https://credemos.com/cdf

---

## Demo: Bring Your Financial Data Onchain

Interactive demo showing custom data feed creation. Three options:
1. **Stablecoin Proof of Reserve**
2. **Net Asset Value (NAV)** — example: "Block Partners" fund
3. **Assets Under Management (AUM)**

## Code Pattern (Go/WASM)

The demo shows a complete Go-based workflow:

1. Library import + WebAssembly setup
2. JSON configuration handling
3. Trigger configuration (cron, EVM log, HTTP)
4. Data fetching via HTTP requests
5. Consensus configuration with median aggregation
6. Onchain data writing

**Key technical details:**
- Go/WASM compilation (Go SDK path)
- Multiple trigger types: cron, EVM log, HTTP
- Consensus: median aggregation for reserve data
- Smart contract interactions: token balances, supply reading, reserve updates
- Multi-chain EVM support with configurable gas limits

## Production Case Study

> "Crypto Finance, part of Deutsche Börse Group, is now live with Chainlink Proof of Reserve"

---

## Relevance to Our Build

The custom-data-feed pattern is the closest template to what we need:
- **Their pattern:** Fetch custodian reserve data → consensus → publish onchain
- **Our pattern:** Fetch carbon intensity data → consensus → publish routing decision onchain

Same architecture, different data domain.
