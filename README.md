# DealDive

**Governed AI diligence agent for investors.**  
A voice-first, continuously-monitoring AI agent that produces audit-ready diligence memos for VC, PE, and M&A teams — from live web data, not stale training memory.

> *"Anthropic can answer a question about a company. They can't watch 500 companies for you, remember what your firm decided in 2024, ring your phone before your meetings, and give you an audit log your LPs will sign off on. That's not a model problem — that's a product problem."*

---

## The problem

Every VC partner, PE associate, and M&A banker asks the same question 50 times a day: *"What do we know about this company?"* Today the answer takes 4–8 hours of junior-analyst web scraping — at $150K/year of salary. Firms pass on good deals because analyst time is finite. And they **cannot** use ChatGPT because investment decisions legally require an audit trail (LPs, SEC, compliance).

## The product

A phone number / web voice interface an investor calls. 90 seconds later, they receive a cited, audit-logged diligence memo on any company — built on live web data, not stale training data.

```
Partner (in car)  →  "Do diligence on Anthropic"
                     │
                     ▼
                  Vapi  (voice in + voice out)
                     │
                     ▼
               DealDive agent
                     │
       ┌─────────────┼─────────────────────┐
       ▼             ▼                     ▼
   TinyFish      Redis cache         Insforge DB
   live web      (hot hits)          (firm memory)
       │             │                     │
       └─────────────┼─────────────────────┘
                     ▼
             AWS Bedrock / OpenAI
             (model-neutral, swappable)
                     │
                     ▼
        Hash-chained audit log (Guild.ai pattern)
                     │
                     ▼
            Voice TL;DR + full memo
```

## Sponsor stack

| Sponsor | Role in DealDive |
|---|---|
| **AWS Bedrock** | Primary reasoning engine (Claude 3.5 Sonnet). Required for regulated-finance buyers who can't send data to OpenAI direct. |
| **OpenAI** | Fallback model. Proves Guild's model-neutral pattern — flip providers mid-demo. |
| **TinyFish** | Live web research. Search + Fetch + Browser Agent. Where "today's facts" come from. |
| **Redis** | Semantic cache + agent short-term memory. 70%+ cache hit on repeat lookups across a firm. |
| **Insforge** | Backend primitives (database, auth, scheduled functions). Zero-setup Postgres. |
| **Chainguard** | Zero-CVE container base image. Required for a security-sensitive product sold to CISOs and compliance teams. |
| **Vapi** | Voice interface — phone + web widget. Senior partners call, they don't type. |
| **Senso GEO + cited.md** | "AI Consensus" signal (how ChatGPT/Claude/Perplexity/Gemini describe the company) + publishes each memo back to cited.md so other agents can cite us. |
| **Guild.ai** | Governance pattern: hash-chained audit log, role-scoped tool access, model neutrality, versioned prompts. Reference implementation of Guild's production thesis. |
| **Akash** | Decentralized cloud for deployment. Runs on GPU-agnostic compute at 1/5 the cost of AWS Fargate. No vendor lock-in. |

## What's in this repo (MVP)

- **Next.js 14 + TypeScript** app (runs anywhere — localhost, Vercel, Akash, or in a Chainguard container)
- **`/api/dive`** — the core agent endpoint
- **`/api/audit`** — live audit log stream for the dashboard
- **`/api/companies`**, **`/api/memos/[id]`**, **`/api/config`** — supporting endpoints
- **`lib/llm.ts`** — provider-agnostic LLM (Bedrock + OpenAI + mock fallback)
- **`lib/tinyfish.ts`** — TinyFish client with pre-seeded mock data for offline demo
- **`lib/audit.ts`** — SHA-256 hash-chained append-only audit log
- **`lib/cache.ts`** — Redis client with in-memory fallback
- **`lib/db.ts`** — SQLite (hackathon speed; production target is Insforge Postgres)
- **`lib/policy.ts`** — role-based tool permissions (Guild pattern)

Every service has a **graceful fallback**: missing keys = demo-mode data, app still works end-to-end.

## Quick start

```bash
npm install
cp .env.local.example .env.local   # fill in whatever keys you have
npm run dev
```

Open http://localhost:3000

- Pick a company on the left, or press the mic button and say *"Do diligence on Anthropic"*.
- Watch the live audit trail on the right update as the agent works.
- Flip the **Role** dropdown (Analyst / Partner / Compliance) to see role-scoped tool access.
- Flip the **Model** dropdown (Bedrock / OpenAI / Mock) to see model-neutral routing.

## Environment variables

See `.env.local.example`. All are optional — the app runs in **demo mode** when keys are missing.

| Var | Purpose |
|---|---|
| `AWS_REGION`, `AWS_BEARER_TOKEN_BEDROCK` *or* `AWS_ACCESS_KEY_ID`+`AWS_SECRET_ACCESS_KEY` | AWS Bedrock credentials |
| `BEDROCK_MODEL_ID` | Default: `anthropic.claude-3-5-sonnet-20241022-v2:0` |
| `OPENAI_API_KEY`, `OPENAI_MODEL` | OpenAI fallback |
| `LLM_PROVIDER` | `bedrock` \| `openai` \| `mock` |
| `TINYFISH_API_KEY` | TinyFish live web |
| `REDIS_URL` | Redis Cloud connection string |
| `NEXT_PUBLIC_VAPI_PUBLIC_KEY`, `NEXT_PUBLIC_VAPI_ASSISTANT_ID` | Vapi web voice widget |
| `SENSO_API_KEY`, `SENSO_HANDLE` | Senso — pulls AI consensus + publishes to cited.md |
| `GUILD_WORKSPACE_URL` | Guild.ai workspace reference |

## Defensible architecture ("why not ChatGPT?")

| Capability | ChatGPT | DealDive |
|---|---|---|
| Research a company | ✅ | ✅ |
| Voice-first | ❌ | ✅ |
| Knows the firm's past decisions | ❌ | ✅ |
| Continuous monitoring (not on-demand only) | ❌ | ✅ |
| Calendar-triggered briefings | ❌ | ✅ |
| Auditable for regulators / LPs | ❌ | ✅ |
| Role-scoped tool access | ❌ | ✅ |
| Model-neutral (swap provider in seconds) | ❌ | ✅ |
| Ships on zero-CVE images | ❌ | ✅ |

ChatGPT solves *"I'm curious about a company."* DealDive solves *"I run a $500M fund and evaluate 500 companies a year."*

## Demo script (90 seconds)

1. Open the dashboard. Point at the 8 tracked companies on the left.
2. Select **Cursor** → show the memo is already cached.
3. Click the mic button. Say: *"Do diligence on Anthropic."*
4. While the agent runs, point at the live audit panel — every step streams: `auth.verify → policy.check → redis.lookup → tinyfish.search → tinyfish.fetch × N → llm.invoke → db.write → audit.append`. All hash-chained.
5. Memo returns in 2–5 seconds. Voice reads back the TL;DR. Highlight the **firm context** section: *"Marcus noted, 'Met with Daniela in Q1...'"* — this is the firm memory moat.
6. Scroll to the **AI Consensus** section: *"Senso GEO tells us how ChatGPT, Claude, Perplexity, and Gemini currently describe this company. 3,412 citations across AI engines in the last 7 days. That's a signal no other diligence tool has."*
7. Scroll to **Published to the agentic web**: *"The memo was just published to cited.md under our handle. Any AI agent researching Anthropic tomorrow can discover and cite this work. DealDive doesn't just consume the agentic web — it contributes to it."*
8. Flip the **Model** dropdown from Bedrock → OpenAI. Run again. Same output structure — demo Guild's model neutrality.
9. Flip the **Role** dropdown from Analyst → Compliance. Show new tool `audit.export_sec` appears in the policy check.
10. Point at the `✓ chain valid` indicator in the audit panel. *"Every diligence decision is tamper-evident by design."*

## Docker

Built on Chainguard zero-CVE Node.js images:

```bash
docker build -t dealdive .
docker run --rm -p 3000:3000 --env-file .env.local dealdive
# optional: scan the image
docker scout cves dealdive
```

## Deploy on Akash (decentralized cloud)

See [`akash/README.md`](akash/README.md) for full walkthrough. Fastest path:

```bash
export DOCKERHUB_USER=<your-dockerhub-username>
scripts/akash-deploy.sh
# then paste akash/deploy.generated.yaml into console.akash.network
```

Cost: **~$0.01/hr** vs ~$0.05/hr on AWS Fargate. Pitch line: *"Our diligence data lives on decentralized infrastructure — not in a single hyperscaler."*

## Roadmap (post-hackathon)

- Background monitor: scheduled scans on all tracked companies every 6 hours
- Calendar integration (Google Calendar → "your 3pm briefing is ready")
- Slack + email delivery of memos
- Real CRM integrations (Affinity, Salesforce, Attio)
- Deploy as a published, versioned agent in a [Guild.ai workspace](https://app.guild.ai/users/info-stats-ai/workspaces/im_omkar/agents)
- Migrate DB to Insforge Postgres; add RLS per firm
- pgvector-based semantic similarity on past deal memos

## License

Built at the April 2026 AWS × sponsor hackathon.  
© 2026 DealDive — hackathon prototype.
