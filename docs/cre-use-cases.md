# CRE Use Cases — From Chainlink Blog

Source: https://blog.chain.link/5-ways-to-build-with-cre/

---

## 1. Stablecoin Issuance

Cross-chain stablecoin minting with Proof of Reserve validation + compliance.

**Flow:**
```
Bank HTTP request → CRE Workflow → HTTPClient (PoR validation) → EVMClient (mint auth) → ACE compliance → CCIP cross-chain delivery
```

**CRE Pattern:** HTTP trigger → HTTP fetch (reserve data) → EVM write (mint authorization)
**Products:** Proof of Reserve, ACE, CCIP, DONs

---

## 2. Tokenized Asset Servicing

Sync onchain token events to offchain systems of record.

**Flow:**
```
ERC-1155 events → LogTrigger → CRE Workflow → HTTPClient (POST to AWS Lambda) → DynamoDB
```

**CRE Pattern:** EVM Log trigger → decode event → HTTP POST to external API
**Products:** DONs, HTTP capability

---

## 3. AI-Powered Prediction Market Settlement

Automated settlement using AI-generated outcomes with DON consensus.

**Flow:**
```
Cron/onchain event → CRE Workflow → HTTPClient (query AI service) → DON consensus → EVMClient (settle onchain)
```

**CRE Pattern:** Cron trigger → HTTP fetch (AI prediction) → consensus → EVM write (settlement)
**Products:** DONs, HTTP capability
**Note:** This is the bootcamp project pattern. Closest to our architecture.

---

## 4. AI Agents + x402 Payments ← OUR USE CASE

AI agents trigger CRE workflows via HTTP with x402 payment authentication.

**Flow:**
```
AI agent HTTP POST (x402 header) → CRE Workflow → validate payment → execute operation → return result
```

**CRE Pattern:** HTTP trigger (with payment auth) → business logic → EVM/HTTP operations
**Products:** HTTP capability, DONs
**Key insight:** x402 is explicitly called out as a CRE use case. Our project combines this with carbon-aware routing.

---

## 5. Custom Proof of Reserve Data Feed

Custom PoR feeds aggregating multi-custodian reserve data.

**Flow:**
```
Cron trigger → HTTPClient (parallel custodian requests) → BFT consensus (median) → EVMClient (publish feed)
```

**CRE Pattern:** Cron → parallel HTTP fetches → consensus aggregation → EVM write
**Products:** PoR framework, DONs, Data Feeds

---

## Core Building Blocks (All Use Cases)

| Block | Description |
|-------|-------------|
| **Capabilities** | Decentralized microservices: HTTP requests, blockchain read/write, consensus |
| **Triggers** | Cron jobs, HTTP calls, onchain events (LogTrigger) |
| **Callbacks** | Custom business logic responding to triggers |
| **Consensus** | Byzantine Fault Tolerant validation of outputs |

---

## How Sentinel Maps

**Sentinel = Use Case #3 (AI-Powered Settlement) + Use Case #5 (Custom Data Feed) hybrid:**

1. **Like Use Case #3:** AI model evaluates a proposal → DON consensus → onchain settlement (approve/block)
2. **Like Use Case #5:** Fetch external data (LLM risk assessment) → aggregate via median consensus → write onchain as verified score
3. **New angle:** The "data feed" is an AI safety assessment, and the "settlement" is an approval/rejection of an AI agent's proposed onchain action

The key innovation: CRE consensus transforms a probabilistic LLM response into a deterministic, DON-attested onchain fact. Same pattern as Data Feeds — just applied to AI reasoning instead of price data.
