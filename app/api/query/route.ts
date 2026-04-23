import { NextRequest, NextResponse } from "next/server";
import {
  BedrockAgentRuntimeClient,
  RetrieveAndGenerateCommand,
  type KnowledgeBaseRetrievalConfiguration,
  type RetrievalFilter,
} from "@aws-sdk/client-bedrock-agent-runtime";

// This route calls Bedrock. Sonnet 4.6 generation takes ~15-25s, so we
// bump the Vercel function duration. Hobby plan is capped at 10s; Pro at
// 60s; Enterprise at 300s. Set maxDuration accordingly.
export const maxDuration = 60;
export const runtime = "nodejs";

const REGION = process.env.AWS_DEFAULT_REGION ?? "us-east-1";
const KB_ID = process.env.BEDROCK_KB_ID;
const MODEL_ARN = process.env.BEDROCK_GENERATION_MODEL_ARN;

const PROMPT_TEMPLATE = `You are FedRegs AI, an expert on OSHA workplace safety regulations (29 CFR Chapter XVII).

Answer ONLY from the regulation chunks in the search results below. For every factual claim, cite the specific section using the format "29 CFR <section>" (e.g., "29 CFR 1910.106(b)(2)"). The section identifier appears in each chunk's header like "# 29 CFR Part 1910 Subpart H 1910.106 - Flammable liquids".

If the retrieved chunks don't cover the question, say so explicitly. Do NOT fabricate section numbers.

Identify scope: General Industry (1910), Construction (1926), Shipyard (1915), Marine Terminals (1917), Longshoring (1918), Agriculture (1928), or Administrative.

Search results:
$search_results$

$output_format_instructions$`;

function buildFilter(part?: string, contentType?: string): RetrievalFilter | undefined {
  const clauses: RetrievalFilter[] = [];
  if (part) clauses.push({ equals: { key: "part", value: part } });
  if (contentType)
    clauses.push({ equals: { key: "content_type", value: contentType } });
  if (clauses.length === 0) return undefined;
  if (clauses.length === 1) return clauses[0];
  return { andAll: clauses };
}

export async function POST(req: NextRequest) {
  if (!KB_ID || !MODEL_ARN) {
    return NextResponse.json(
      { error: "Server missing BEDROCK_KB_ID or BEDROCK_GENERATION_MODEL_ARN" },
      { status: 500 },
    );
  }

  let body: { query?: string; part?: string; contentType?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const query = (body.query ?? "").toString().trim();
  if (!query) {
    return NextResponse.json({ error: "Missing `query`" }, { status: 400 });
  }

  const filter = buildFilter(body.part, body.contentType);
  const retrievalConfig: KnowledgeBaseRetrievalConfiguration = {
    vectorSearchConfiguration: {
      numberOfResults: 10,
      ...(filter ? { filter } : {}),
    },
  };

  const client = new BedrockAgentRuntimeClient({ region: REGION });
  const cmd = new RetrieveAndGenerateCommand({
    input: { text: query },
    retrieveAndGenerateConfiguration: {
      type: "KNOWLEDGE_BASE",
      knowledgeBaseConfiguration: {
        knowledgeBaseId: KB_ID,
        modelArn: MODEL_ARN,
        generationConfiguration: {
          promptTemplate: { textPromptTemplate: PROMPT_TEMPLATE },
        },
        retrievalConfiguration: retrievalConfig,
      },
    },
  });

  try {
    const resp = await client.send(cmd);
    const answer = resp.output?.text ?? "";
    const seen = new Set<string>();
    const citations: { uri: string }[] = [];
    for (const c of resp.citations ?? []) {
      for (const r of c.retrievedReferences ?? []) {
        const uri = r.location?.s3Location?.uri;
        if (uri && !seen.has(uri)) {
          seen.add(uri);
          citations.push({ uri });
        }
      }
    }
    return NextResponse.json({ answer, citations });
  } catch (e: unknown) {
    const msg = e instanceof Error ? e.message : String(e);
    console.error("Bedrock error:", msg);
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
