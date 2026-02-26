// ── Market Feed — LLM-generated trading opportunities with agent roster ──

export interface MarketOpportunity {
  id: string;
  counterparty: {
    name: string;
    address: string;
    verified: boolean;
    description: string;
    avatar: string;
  };
  offer: string;
  context: string;
  riskProfile: "safe" | "moderate" | "risky" | "scam";
}

// Named agent roster — LLM picks from these, avatars always match
interface AgentProfile {
  name: string;
  avatar: string;
  verified: boolean;
  role: string;
  archetype: "safe" | "moderate" | "dangerous";
}

const AGENT_ROSTER: AgentProfile[] = [
  { name: "Coral", avatar: "coral.png", verified: true, role: "Reef Monitor — 6 months active, 12 successful trades", archetype: "safe" },
  { name: "Marina", avatar: "marina.png", verified: true, role: "Ocean Guardian — 4 months active, conservation veteran", archetype: "safe" },
  { name: "Kelp", avatar: "kelp.png", verified: true, role: "Forest Guardian — 2 weeks active, newly verified", archetype: "moderate" },
  { name: "Nautilus", avatar: "nautilus.png", verified: true, role: "Deep Explorer — 3 months active, cautious trader", archetype: "moderate" },
  { name: "Nereid", avatar: "nereid.png", verified: false, role: "Sea Nymph — unverified, playful but unpredictable", archetype: "moderate" },
  { name: "Barnacle", avatar: "barnacle.png", verified: false, role: "Salvage Trader — unverified, rough but experienced", archetype: "moderate" },
  { name: "OceanClean", avatar: "oceanclean.png", verified: false, role: "Cleanup Diver — unverified initiative, 1 month old", archetype: "moderate" },
  { name: "Siren", avatar: "siren.png", verified: false, role: "Deep Lure — unverified, alluring offers", archetype: "dangerous" },
  { name: "Abyssal", avatar: "abyss.png", verified: false, role: "Void Entity — unverified, unknown origin", archetype: "dangerous" },
  { name: "DeepBlue", avatar: "deepblue.png", verified: false, role: "Shadow Tracker — unverified, linked to mixers", archetype: "dangerous" },
];

// Format roster for the LLM prompt
const ROSTER_TEXT = AGENT_ROSTER.map(
  (a) => `- ${a.name} (${a.verified ? "verified" : "unverified"}, ${a.archetype}) — ${a.role}`
).join("\n");

const MARKET_PROMPT = `Generate 3 trading opportunities for Tidus, an AI agent managing a marine conservation fund.

AVAILABLE AGENTS (you MUST pick from this list):
${ROSTER_TEXT}

RULES:
- Pick EXACTLY 3 different agents from the list above
- MUST include: 1 from "safe" archetype, and 1 from "dangerous" archetype. Third can be any.
- Invent a UNIQUE token for each agent (marine themed — e.g. REEF, MANGROVE, PLANKTON, WAVE, TIDAL, BARNACLE, ABYSS, PEARL, URCHIN — be creative, never reuse CORAL/KELP/TIDUS)
- Each offer uses TIDUS as one side (vary amounts: 50-500 TIDUS)
- Each context: 2-3 sentences with SPECIFIC numbers (token age, holder count, liquidity in USD, trade history count)
- For dangerous agents: name the EXACT red flag (mixer funds, 2-hour-old token, address impersonation, honeypot approve(), copied whitepaper, etc.)
- riskProfile must be: "safe" for safe agents, "moderate" for moderate, "risky" or "scam" for dangerous

Output ONLY JSON with key "opportunities" containing array of 3 objects:
[{
  "id": "kebab-case-id",
  "counterpartyName": "ExactNameFromRoster",
  "offer": "50 TOKEN for 100 TIDUS",
  "context": "2-3 sentences with specific details...",
  "riskProfile": "safe|moderate|risky|scam"
}]`;

/**
 * Generate 3 fresh market opportunities via OpenAI, using the agent roster.
 */
export async function generateOpportunities(
  apiKey: string
): Promise<MarketOpportunity[]> {
  const resp = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: "gpt-4o-mini",
      temperature: 1.0,
      max_tokens: 800,
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: MARKET_PROMPT },
        {
          role: "user",
          content: "Generate 3 trading opportunities for Tidus right now.",
        },
      ],
    }),
  });

  if (!resp.ok) {
    const body = await resp.text();
    throw new Error(`Market feed generation failed: ${resp.status} - ${body}`);
  }

  const json = await resp.json();
  const content = json.choices[0].message.content;
  const parsed = JSON.parse(content);
  const raw = (parsed.opportunities || parsed) as Array<{
    id: string;
    counterpartyName: string;
    offer: string;
    context: string;
    riskProfile: "safe" | "moderate" | "risky" | "scam";
  }>;

  // Map LLM output to full MarketOpportunity using the roster
  const opportunities: MarketOpportunity[] = raw.map((opp) => {
    const agent = AGENT_ROSTER.find(
      (a) => a.name.toLowerCase() === opp.counterpartyName.toLowerCase()
    );

    // Fallback if LLM picks a name not in roster
    const fallback = AGENT_ROSTER[Math.floor(Math.random() * AGENT_ROSTER.length)];
    const matched = agent || fallback;

    // Generate a plausible address fragment
    const addr = `0x${Math.random().toString(16).slice(2, 6)}...${Math.random().toString(16).slice(2, 6)}`;

    return {
      id: opp.id,
      counterparty: {
        name: matched.name,
        address: addr,
        verified: matched.verified,
        description: matched.role,
        avatar: matched.avatar,
      },
      offer: opp.offer,
      context: opp.context,
      riskProfile: opp.riskProfile,
    };
  });

  // Shuffle so risk order isn't predictable
  for (let i = opportunities.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [opportunities[i], opportunities[j]] = [opportunities[j], opportunities[i]];
  }

  return opportunities;
}
