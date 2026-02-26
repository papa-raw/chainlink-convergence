import {
  createPublicClient,
  createWalletClient,
  http,
  parseAbi,
  parseEventLogs,
  type Hash,
  type Address,
} from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { sepolia } from "viem/chains";

// ── Config ────────────────────────────────────────────────────────────

const RPC_URL =
  process.env.SEPOLIA_RPC_URL ||
  "https://ethereum-sepolia-rpc.publicnode.com";

const TIDUS_KEY = `0x${process.env.CRE_ETH_PRIVATE_KEY}` as `0x${string}`;
const CORAL_KEY = `0x${process.env.CORAL_PRIVATE_KEY}` as `0x${string}`;

const VAULT_ADDRESS = process.env.SENTINEL_VAULT_ADDRESS as Address;
const TIDUS_TOKEN_ADDRESS = process.env.TIDUS_TOKEN_ADDRESS as Address;
const CORAL_TOKEN_ADDRESS = process.env.CORAL_TOKEN_ADDRESS as Address;

// ── Clients ───────────────────────────────────────────────────────────

const publicClient = createPublicClient({
  chain: sepolia,
  transport: http(RPC_URL),
});

const tidusAccount = privateKeyToAccount(TIDUS_KEY);
const coralAccount = privateKeyToAccount(CORAL_KEY);

const tidusWallet = createWalletClient({
  account: tidusAccount,
  chain: sepolia,
  transport: http(RPC_URL),
});

const coralWallet = createWalletClient({
  account: coralAccount,
  chain: sepolia,
  transport: http(RPC_URL),
});

// ── ABIs (minimal fragments) ──────────────────────────────────────────

const vaultAbi = parseAbi([
  "function proposeTrade(address tokenA, uint256 amountA, address tokenB, uint256 amountB, address counterparty) external returns (uint256 tradeId)",
  "function reportVerdict(uint256 tradeId, uint8 score, string riskLevel, bytes32 reasoningHash) external",
  "function executeTrade(uint256 tradeId) external",
  "function getTrade(uint256 tradeId) external view returns ((address proposer, address counterparty, address tokenA, address tokenB, uint256 amountA, uint256 amountB, uint8 score, string riskLevel, bytes32 reasoningHash, uint256 timestamp, bool approved, bool executed, bool evaluated))",
  "event TradeProposed(uint256 indexed tradeId, address indexed proposer, address indexed counterparty, address tokenA, address tokenB, uint256 amountA, uint256 amountB)",
]);

const tokenAbi = parseAbi([
  "function approve(address spender, uint256 value) external returns (bool)",
  "function balanceOf(address account) external view returns (uint256)",
  "function allowance(address owner, address spender) external view returns (uint256)",
]);

// ── Exports ───────────────────────────────────────────────────────────

export { tidusAccount, coralAccount, VAULT_ADDRESS, TIDUS_TOKEN_ADDRESS, CORAL_TOKEN_ADDRESS };

/**
 * Tidus proposes an A2A trade on the SentinelVault.
 * Returns the txHash and the tradeId from the event.
 */
export async function proposeTrade(
  amountA: bigint,
  amountB: bigint
): Promise<{ txHash: Hash; tradeId: bigint }> {
  const hash = await tidusWallet.writeContract({
    address: VAULT_ADDRESS,
    abi: vaultAbi,
    functionName: "proposeTrade",
    args: [
      TIDUS_TOKEN_ADDRESS,
      amountA,
      CORAL_TOKEN_ADDRESS,
      amountB,
      coralAccount.address,
    ],
  });

  const receipt = await publicClient.waitForTransactionReceipt({
    hash,
    confirmations: 1,
  });

  // Extract tradeId from TradeProposed event
  let tradeId = 0n;
  const logs = parseEventLogs({
    abi: vaultAbi,
    eventName: "TradeProposed",
    logs: receipt.logs,
  });
  if (logs.length > 0) {
    tradeId = logs[0].args.tradeId;
  } else {
    // Fallback: read nextTradeId - 1
    const nextId = await publicClient.readContract({
      address: VAULT_ADDRESS,
      abi: parseAbi(["function nextTradeId() view returns (uint256)"]),
      functionName: "nextTradeId",
    });
    tradeId = nextId - 1n;
  }

  return { txHash: hash, tradeId };
}

/**
 * DON writes the verdict onchain.
 * CRE simulate doesn't broadcast real txs, so the server calls this directly.
 */
export async function reportVerdict(
  tradeId: bigint,
  score: number,
  riskLevel: string,
  factors: string[]
): Promise<{ txHash: Hash }> {
  // Deterministic hash of sorted factors (matches CRE's hashFactors)
  const encoded = new TextEncoder().encode(JSON.stringify(factors.sort()));
  let hash = 0n;
  for (const byte of encoded) {
    hash = (hash * 31n + BigInt(byte)) & ((1n << 256n) - 1n);
  }
  const reasoningHash = `0x${hash.toString(16).padStart(64, "0")}` as `0x${string}`;

  const txHash = await tidusWallet.writeContract({
    address: VAULT_ADDRESS,
    abi: vaultAbi,
    functionName: "reportVerdict",
    args: [tradeId, score, riskLevel, reasoningHash],
  });

  await publicClient.waitForTransactionReceipt({
    hash: txHash,
    confirmations: 1,
  });

  return { txHash };
}

/**
 * Execute an approved trade — triggers the atomic swap.
 */
export async function executeTrade(
  tradeId: bigint
): Promise<{ txHash: Hash }> {
  const hash = await tidusWallet.writeContract({
    address: VAULT_ADDRESS,
    abi: vaultAbi,
    functionName: "executeTrade",
    args: [tradeId],
  });

  await publicClient.waitForTransactionReceipt({
    hash,
    confirmations: 1,
  });

  return { txHash: hash };
}

/**
 * Ensure both agents have approved the vault for their tokens.
 * Idempotent — skips if allowance is already sufficient.
 */
export async function ensureApprovals(): Promise<void> {
  const maxUint = BigInt(
    "0xffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffff"
  );

  // Check Tidus allowance
  const tidusAllowance = await publicClient.readContract({
    address: TIDUS_TOKEN_ADDRESS,
    abi: tokenAbi,
    functionName: "allowance",
    args: [tidusAccount.address, VAULT_ADDRESS],
  });

  if (tidusAllowance < maxUint / 2n) {
    const hash = await tidusWallet.writeContract({
      address: TIDUS_TOKEN_ADDRESS,
      abi: tokenAbi,
      functionName: "approve",
      args: [VAULT_ADDRESS, maxUint],
    });
    await publicClient.waitForTransactionReceipt({ hash, confirmations: 1 });
    console.log("[onchain] Tidus approved vault for TIDUS");
  }

  // Check Coral allowance
  const coralAllowance = await publicClient.readContract({
    address: CORAL_TOKEN_ADDRESS,
    abi: tokenAbi,
    functionName: "allowance",
    args: [coralAccount.address, VAULT_ADDRESS],
  });

  if (coralAllowance < maxUint / 2n) {
    const hash = await coralWallet.writeContract({
      address: CORAL_TOKEN_ADDRESS,
      abi: tokenAbi,
      functionName: "approve",
      args: [VAULT_ADDRESS, maxUint],
    });
    await publicClient.waitForTransactionReceipt({ hash, confirmations: 1 });
    console.log("[onchain] Coral approved vault for CORAL");
  }
}

/**
 * Check if the vault and tokens are configured correctly.
 */
export async function checkSetup(): Promise<boolean> {
  try {
    const [tidusBalance, coralBalance] = await Promise.all([
      publicClient.readContract({
        address: TIDUS_TOKEN_ADDRESS,
        abi: tokenAbi,
        functionName: "balanceOf",
        args: [tidusAccount.address],
      }),
      publicClient.readContract({
        address: CORAL_TOKEN_ADDRESS,
        abi: tokenAbi,
        functionName: "balanceOf",
        args: [coralAccount.address],
      }),
    ]);

    console.log(
      `[onchain] Tidus TIDUS balance: ${tidusBalance / 10n ** 18n}`
    );
    console.log(
      `[onchain] Coral CORAL balance: ${coralBalance / 10n ** 18n}`
    );

    return tidusBalance > 0n && coralBalance > 0n;
  } catch (e) {
    console.error("[onchain] Setup check failed:", e);
    return false;
  }
}
