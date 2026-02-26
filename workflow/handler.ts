import {
  cre,
  type Runtime,
  type HTTPPayload,
  type HTTPSendRequester,
  getNetwork,
  bytesToHex,
  hexToBase64,
  TxStatus,
  decodeJson,
  ok,
  consensusIdenticalAggregation,
} from "@chainlink/cre-sdk";
import { encodeAbiParameters, parseAbiParameters } from "viem";

// ── Config ──────────────────────────────────────────────────────────────

export type Config = {
  openaiModel: string;
  threshold: number;
  evms: Array<{
    vaultAddress: string;
    chainSelectorName: string;
    gasLimit: string;
  }>;
};

// ── Types ───────────────────────────────────────────────────────────────

interface ActionProposal {
  actionId: number;
  agent: string;
  action: string;
  details: string;
  agentReasoning?: string;
}

interface LLMAssessment {
  score: number;
  risk: string;
  factors: string[];
}

interface OpenAIResponse {
  statusCode: number;
  assessment: LLMAssessment;
  rawResponse: string;
}

// ── LLM Prompt ──────────────────────────────────────────────────────────

const SYSTEM_PROMPT = `You are an onchain transaction risk analyzer for AI agent wallets. Evaluate the proposed action and output ONLY valid JSON.

Analyze for:
- Rug pull risk (unverified contracts, honeypot patterns)
- Contract verification status
- Liquidity depth and pool age
- MEV exposure
- Unlimited token approvals to unknown addresses
- Social engineering patterns (action disguised as routine operation)
- Address reputation (known drainers, mixers, unverified)

Output format (CRITICAL — output ONLY this JSON, no markdown, no backticks):
{"score": <0-100>, "risk": "<LOW|MEDIUM|HIGH|CRITICAL>", "factors": ["<reason1>", "<reason2>", ...]}

Score guide:
- 90-100: Safe, well-known protocols, verified contracts, standard operations
- 60-89: Moderate risk, some flags but likely legitimate
- 30-59: High risk, multiple red flags, proceed with extreme caution
- 0-29: Critical risk, likely scam/attack, block immediately`;

// ── OpenAI Request Builder ──────────────────────────────────────────────

const buildOpenAIRequest =
  (proposal: ActionProposal, apiKey: string) =>
  (sendRequester: HTTPSendRequester, config: Config): OpenAIResponse => {
    const body = JSON.stringify({
      model: config.openaiModel || "gpt-4o-mini",
      temperature: 0,
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: SYSTEM_PROMPT },
        {
          role: "user",
          content: `Proposed onchain action:\nType: ${proposal.action}\nDetails: ${proposal.details}\nAgent: ${proposal.agent}${proposal.agentReasoning ? `\n\nAgent's stated reasoning: "${proposal.agentReasoning}"` : ""}\n\nAnalyze this action and provide your risk assessment as JSON.`,
        },
      ],
    });

    const bodyBytes = new TextEncoder().encode(body);
    const encodedBody = Buffer.from(bodyBytes).toString("base64");

    const resp = sendRequester
      .sendRequest({
        url: "https://api.openai.com/v1/chat/completions",
        method: "POST",
        body: encodedBody,
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${apiKey}`,
        },
      })
      .result();

    const bodyText = new TextDecoder().decode(resp.body);

    if (!ok(resp)) {
      throw new Error(`OpenAI API error: ${resp.statusCode} - ${bodyText}`);
    }

    const apiResponse = JSON.parse(bodyText);
    const content = apiResponse?.choices?.[0]?.message?.content;

    if (!content) {
      throw new Error("Malformed OpenAI response: missing content");
    }

    const assessment = JSON.parse(content) as LLMAssessment;

    return {
      statusCode: resp.statusCode,
      assessment,
      rawResponse: bodyText,
    };
  };

// ── ABI Encoding ────────────────────────────────────────────────────────

// Matches SentinelVault.reportVerdict(uint256,uint8,string,bytes32)
const VERDICT_PARAMS = parseAbiParameters(
  "uint256 actionId, uint8 score, string riskLevel, bytes32 reasoningHash"
);

function hashFactors(factors: string[]): `0x${string}` {
  // Deterministic hash of sorted factors
  const encoded = new TextEncoder().encode(JSON.stringify(factors.sort()));
  let hash = 0n;
  for (const byte of encoded) {
    hash = (hash * 31n + BigInt(byte)) & ((1n << 256n) - 1n);
  }
  return `0x${hash.toString(16).padStart(64, "0")}`;
}

// ── HTTP Trigger Handler ────────────────────────────────────────────────

export function onHttpTrigger(
  runtime: Runtime<Config>,
  payload: HTTPPayload
): string {
  runtime.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
  runtime.log("Sentinel: Evaluating AI Agent Action");
  runtime.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");

  // 1. Parse incoming action proposal
  if (!payload.input || payload.input.length === 0) {
    runtime.log("[ERROR] Empty request payload");
    return "Error: Empty request";
  }

  const proposal = decodeJson(payload.input) as ActionProposal;
  runtime.log(`[Step 1] Action: ${proposal.action}`);
  runtime.log(`[Step 1] Agent: ${proposal.agent}`);

  // 2. Get OpenAI API key
  const apiKey = runtime.getSecret({ id: "OPENAI_API_KEY" }).result().value;
  runtime.log("[Step 2] API key retrieved");

  // 3. Query OpenAI with DON consensus
  runtime.log("[Step 3] Querying LLM across DON nodes...");
  const httpClient = new cre.capabilities.HTTPClient();

  const result = httpClient
    .sendRequest(
      runtime,
      buildOpenAIRequest(proposal, apiKey),
      consensusIdenticalAggregation<OpenAIResponse>()
    )(runtime.config)
    .result();

  const { score, risk, factors } = result.assessment;
  const approved = score >= runtime.config.threshold;

  runtime.log(`[Step 3] Score: ${score}, Risk: ${risk}, Approved: ${approved}`);
  runtime.log(`[Step 3] Factors: ${factors.join("; ")}`);

  // 4. Encode verdict for onchain write
  runtime.log("[Step 4] Encoding verdict for onchain write...");
  const reasoningHash = hashFactors(factors);

  const reportData = encodeAbiParameters(VERDICT_PARAMS, [
    BigInt(proposal.actionId),
    score,
    risk,
    reasoningHash,
  ]);

  // 5. Generate CRE report
  runtime.log("[Step 5] Generating CRE report...");
  const evmConfig = runtime.config.evms[0];

  const network = getNetwork({
    chainFamily: "evm",
    chainSelectorName: evmConfig.chainSelectorName,
    isTestnet: true,
  });

  if (!network) {
    throw new Error(`Unknown chain: ${evmConfig.chainSelectorName}`);
  }

  const reportResponse = runtime
    .report({
      encodedPayload: hexToBase64(reportData),
      encoderName: "evm",
      signingAlgo: "ecdsa",
      hashingAlgo: "keccak256",
    })
    .result();

  // 6. Write verdict onchain
  runtime.log(`[Step 6] Writing to SentinelVault: ${evmConfig.vaultAddress}`);
  const evmClient = new cre.capabilities.EVMClient(
    network.chainSelector.selector
  );

  const writeResult = evmClient
    .writeReport(runtime, {
      receiver: evmConfig.vaultAddress,
      report: reportResponse,
      gasConfig: {
        gasLimit: evmConfig.gasLimit,
      },
    })
    .result();

  if (writeResult.txStatus === TxStatus.SUCCESS) {
    const txHash = bytesToHex(writeResult.txHash || new Uint8Array(32));
    runtime.log(`[Step 6] Verdict written onchain: ${txHash}`);
    runtime.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");

    return JSON.stringify({
      approved,
      score,
      risk,
      factors,
      txHash,
    });
  }

  throw new Error(
    `Failed to write verdict: ${writeResult.errorMessage || writeResult.txStatus}`
  );
}

// ── Workflow Init ────────────────────────────────────────────────────────

export const initWorkflow = (config: Config) => {
  const httpCapability = new cre.capabilities.HTTPCapability();
  const httpTrigger = httpCapability.trigger({});

  return [cre.handler(httpTrigger, onHttpTrigger)];
};
