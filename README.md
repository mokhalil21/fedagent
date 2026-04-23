# FedRegs AI — Frontend (Next.js)

Next.js 14 App Router frontend for FedRegs AI, deployable to Vercel.
Answers natural-language questions about OSHA workplace safety regulations (29 CFR Chapter XVII) using an Amazon Bedrock Knowledge Base backend with citation-grounded Claude Sonnet 4.6 generation.

## Architecture

- **`app/page.tsx`** — client-side chat UI with scope/content filters
- **`app/api/query/route.ts`** — Vercel serverless function that calls Bedrock `RetrieveAndGenerate` and returns `{ answer, citations }`
- **`app/login/page.tsx`** + **`middleware.ts`** — shared-password gate. All routes (pages + `/api/query`) require `fedregs_auth` cookie, set after POSTing the correct password to `/api/login`.
- No WebSockets, no streaming — single request/response, fits Vercel's serverless model
- `maxDuration = 60` — Sonnet 4.6 answers take 15–25s; requires the **Vercel Pro plan** (Hobby is capped at 10s)

## Prerequisites

The backend (Bedrock Knowledge Base + S3 Vectors + IAM) must already exist in your AWS account. That pipeline lives in a separate repo containing the Python scripts (`chunker.py`, `create_kb.py`, `create_agent.py`, `create_frontend_iam.py`, etc.).

You'll need these six values:

- `APP_PASSWORD` — shared password that users must enter on the login screen (e.g. `fedregs`)
- `AWS_ACCESS_KEY_ID` — scoped IAM user's access key
- `AWS_SECRET_ACCESS_KEY` — scoped IAM user's secret
- `AWS_DEFAULT_REGION` — e.g., `us-east-1`
- `BEDROCK_KB_ID` — e.g., `SZ57JRFPBH`
- `BEDROCK_GENERATION_MODEL_ARN` — e.g., `arn:aws:bedrock:us-east-1:<ACCOUNT_ID>:inference-profile/us.anthropic.claude-sonnet-4-6`

The scoped IAM user should have ONLY these permissions (set up in the backend repo's `create_frontend_iam.py`):
- `bedrock:Retrieve`, `bedrock:RetrieveAndGenerate` on the KB ARN
- `bedrock:InvokeModel` on Claude Sonnet 4.6 inference profile + Titan Embed v2
- `bedrock:GetInferenceProfile` on the Sonnet 4.6 profile ARN

## Local development

```bash
npm install
cp .env.local.example .env.local   # fill in the six values above
npm run dev
# → http://localhost:3000
# First visit redirects to /login — enter APP_PASSWORD
```

## Deploy to Vercel

1. Push this repo to GitHub
2. Vercel → New Project → Import this repo
3. Framework preset: **Next.js** (auto-detected)
4. Add the six environment variables (including `APP_PASSWORD`) under Project Settings → Environment Variables
5. **Upgrade to the Pro plan** (Hobby's 10s function timeout can't handle Sonnet 4.6 ~20s latency)
6. Deploy

Vercel will give you a public URL.

## Security

- Never commit `.env.local` — already gitignored
- Use the scoped IAM user, not admin credentials
- If keys leak, rotate them via the backend's `python3 create_frontend_iam.py --rotate`
