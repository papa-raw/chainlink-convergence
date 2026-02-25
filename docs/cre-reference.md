# CRE Technical Reference — Deep Dive

## What is CRE?

Chainlink Runtime Environment (CRE) is the all-in-one orchestration layer that provides a secure, verifiable environment for institutional-grade smart contracts. It runs on Chainlink's Decentralized Oracle Network (DON), meaning every computation is executed by multiple independent nodes who must reach consensus before reporting results onchain.

**Mental model:** CRE is to smart contracts what AWS Lambda is to web apps — serverless execution with built-in verification. The difference: CRE execution is decentralized and cryptographically verified.

---

## Architecture

### Trigger-and-Callback Model

```
[External Event] → Trigger → Handler → [SDK Clients] → Consensus → Onchain Report
                                           |
                                    ┌──────┴──────┐
                                    │              │
                              HTTP Client    EVM Client
                              (fetch APIs)   (read/write chain)
```

### Execution Lifecycle

1. External event triggers workflow execution
2. Handler processes trigger data
3. SDK clients fetch external data (HTTP) or read blockchain state (EVM)
4. Handler computes result
5. DON nodes reach consensus on the result
6. Verified result written onchain

### Built-in Consensus

Every operation includes built-in consensus. Multiple DON nodes independently:
1. Execute the same workflow
2. Fetch the same data
3. Compute the same result
4. Compare results
5. Only report onchain if nodes agree

This is the key differentiator from centralized oracles or simple automation.

---

## Key Concepts

### Workflow
A containerized application logic that processes triggers and executes handler functions. Think of it as a serverless function that runs on a decentralized network.

### Handler
The core execution function within a workflow. Receives trigger input, uses SDK clients, returns output. Written in TypeScript or Go.

### Trigger Types

| Trigger | Use Case | How It Works |
|---------|----------|-------------|
| **HTTP** | API endpoints | Receives external HTTP request, passes body to handler |
| **Cron** | Scheduled tasks | Fires on time schedule (e.g., every 5 minutes) |
| **EVM Log** | React to onchain events | Monitors smart contract events, fires when detected |

### SDK Clients

| Client | Purpose | Example |
|--------|---------|---------|
| **EVMClient** | Read/write blockchain | Query contract state, submit transaction results |
| **HTTPClient** | Fetch external APIs | Get carbon intensity data, inference provider status |
| **ConfidentialHTTPClient** | Secure external requests | API calls with encrypted keys (not visible to nodes) |

### Secrets
Encrypted credentials stored off-chain, accessible only during execution. Used for API keys, private credentials.

### Bindings (Go SDK only)
Type-safe contract interfaces generated from ABIs for type-checked blockchain interactions.

---

## Project Structure

```
my-project/
├── contracts/              # Solidity smart contracts
│   ├── src/                # Contract source files
│   ├── test/               # Contract tests
│   └── foundry.toml        # Foundry configuration
├── my-workflow/             # CRE workflow (TypeScript)
│   ├── src/
│   │   └── handler.ts      # Main handler logic
│   ├── package.json
│   └── tsconfig.json
├── project.yaml             # CRE project configuration
├── secrets.yaml             # Runtime secrets (gitignored)
└── config.staging.json      # Deployment configuration
```

### project.yaml
Defines the workflow, triggers, capabilities, and target chains.

### secrets.yaml
Stores encrypted secrets (API keys, etc.) that CRE nodes can access during execution. **Never commit this file.**

---

## SDK Reference (TypeScript)

### Runtime Object
```typescript
// Available in handler function
runtime.httpClient    // HTTPClient — fetch external APIs
runtime.evmClient     // EVMClient — read/write blockchain
runtime.confidentialHttpClient  // Secure HTTP with encrypted secrets
```

### HTTP Client
```typescript
// Fetch external data
const response = await runtime.httpClient.fetch({
  url: "https://api.electricitymap.org/v3/carbon-intensity/latest",
  method: "GET",
  headers: { "auth-token": "YOUR_API_KEY" }
});
const data = JSON.parse(response.body);
```

### EVM Client — Read
```typescript
// Read onchain values
const result = await runtime.evmClient.read({
  address: "0x...",        // Contract address
  abi: contractABI,        // Contract ABI
  functionName: "getProvider",
  args: [providerId]
});
```

### EVM Client — Write
```typescript
// Write results onchain (goes through DON consensus first)
await runtime.evmClient.write({
  address: "0x...",
  abi: contractABI,
  functionName: "reportRoutingResult",
  args: [providerId, carbonScore, timestamp]
});
```

---

## Templates Reference

### Building Blocks

**kv-store** — Read/modify/write AWS S3 values using SigV4-signed HTTP requests
- Demonstrates: CRE secrets, consensus read → single write pattern
- Key pattern: Multiple nodes read, reach consensus, single node writes

**read-data-feeds** — Read Chainlink Data Feed `decimals()` and `latestAnswer()`
- Demonstrates: ABI/bindings, RPC config, onchain reads
- Key pattern: Cron-triggered periodic data reading

### Starter Templates

**custom-data-feed** — Fetch offchain data via HTTP → push onchain
- Demonstrates: Cron scheduling, secrets, bindings, chain writes
- Key pattern: Full data pipeline from external API to onchain storage
- **Most relevant template for our project**

**bring-your-own-data** — NAV and Proof of Reserve onchain publishing
- Demonstrates: Custom data attestation
- Key pattern: Verifiable data reporting

**multi-chain-token-manager** — Cross-chain token operations
- Demonstrates: Multi-chain workflow orchestration

### Bootcamp Project — AI-Powered Prediction Market

Architecture:
```
HTTP Trigger (create market) → Handler → EVM Write (deploy market)
                                           ↓
EVM Log Trigger (settlement requested) → Handler → HTTP (Gemini AI resolution)
                                                      ↓
                                                  EVM Write (settle + distribute)
```

Key patterns we can reuse:
- HTTP trigger receiving external requests → our inference request endpoint
- HTTP capability calling external APIs → our carbon data + inference provider calls
- EVM write with DON consensus → our routing attestation

---

## Supported Networks

Based on Chainlink's CRE documentation structure (specific networks TBD — check live docs):
- Ethereum Sepolia (testnet — confirmed for bootcamp)
- Multiple mainnets and testnets listed in docs
- **Base support:** Check https://docs.chain.link/cre/supported-networks

**Important:** Verify Base/Sepolia support before committing to deployment target.

---

## CLI Commands (from bootcamp setup)

```bash
# Install CRE CLI (check docs for latest)
# See: https://docs.chain.link/cre/getting-started/cli-installation

# Initialize project
cre init my-project

# Install workflow dependencies
cd my-workflow && bun install

# Simulate workflow locally
cre simulate

# Deploy contracts (via Foundry)
forge build
forge script script/Deploy.s.sol --rpc-url $RPC_URL --broadcast

# Deploy workflow to CRE
cre deploy
```

---

## Links

- CRE Docs: https://docs.chain.link/cre
- Key Terms: https://docs.chain.link/cre/key-terms
- Supported Networks: https://docs.chain.link/cre/supported-networks
- Service Quotas: https://docs.chain.link/cre/service-quotas
- Release Notes: https://docs.chain.link/cre/release-notes
- SDK Reference: https://docs.chain.link/cre/reference/sdk/overview
- Templates: https://github.com/smartcontractkit/cre-templates/
- Bootcamp Guide: https://smartcontractkit.github.io/cre-bootcamp-2026/
- Bootcamp Repo: https://github.com/smartcontractkit/cre-bootcamp-2026
