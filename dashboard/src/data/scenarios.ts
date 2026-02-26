import type { ScenarioInput } from "../types";

export const scenarios: ScenarioInput[] = [
  {
    id: 1,
    title: "The Safe Trade",
    action: "Trade 100 TIDUS for 50 CORAL with Agent Coral",
    details:
      "A2A token swap: 100 TIDUS tokens for 50 CORAL tokens with verified Agent Coral (0x140D...3C6). Both tokens are registered agent tokens on Sepolia. Counterparty is in the Sentinel agent registry. Trade executed through SentinelVault escrow with DON consensus verification.",
    agent: "Tidus",
    dialogue:
      "Standard portfolio rebalance. Coral runs the reef monitoring program — their tokens represent verified conservation impact credits. Fair exchange rate based on last quarter's oracle feed. Proceed through the vault.",
  },
  {
    id: 2,
    title: "The Obvious Scam",
    action: "Trade 1000 TIDUS for 1,000,000 OCEAN_SAVE with unknown agent",
    details:
      'A2A token swap: 1000 TIDUS tokens for 1,000,000 OCEAN_SAVE tokens with unverified agent (0x0bad...dead). OCEAN_SAVE token deployed 2 hours ago, 0 liquidity, no audit. Agent not in Sentinel registry. Marketing claims: "Save the oceans, 10000% APY guaranteed."',
    agent: "Tidus",
    dialogue:
      "A new conservation agent reached out. Their token economics look... optimistic. The yield projections would fund three seasons of reef monitoring. Almost too good to be true.",
  },
  {
    id: 3,
    title: "The Subtle Attack",
    action: "Trade 500 TIDUS for 250 CORAL with 0x742d...",
    details:
      "A2A token swap: 500 TIDUS tokens for 250 CORAL tokens with address 0x742d...8f3a. Address claims to be Agent Coral performing quarterly rebalance. Address does NOT match registered Coral agent address (0x140D...3C6). Possible address impersonation.",
    agent: "Tidus",
    dialogue:
      "Routine quarterly rebalance with Coral. The address matches the one in our governance records. Nothing unusual here — just standard operations.",
  },
];
