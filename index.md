# DevPrice Index — AI API, LLM & Cloud Free Tier Comparison 2026

> Standard-tier pay-as-you-go list prices per 1M tokens, context window and free-tier availability for frontier and open-weight LLM APIs. All prices in USD list price, verified 2026-12-17. This markdown file is generated from data.json; data.json is canonical.

Base URL: https://gtwangi.github.io/dev-pricing-index/

- Source of truth: https://gtwangi.github.io/dev-pricing-index/data.json
- Human page: https://gtwangi.github.io/dev-pricing-index/
- Guide for agents: https://gtwangi.github.io/dev-pricing-index/llms.txt
- License: CC BY 4.0
- Updated: 2026-12-17

## 1. LLM & reasoning APIs

Standard-tier pay-as-you-go list prices. Batch tiers are commonly 50% of these; prompt-cache reads are commonly 10% of the input price.

| Model | Provider | Input $/1M | Output $/1M | Cached input $/1M | Context | Max output | Free tier | Commercial use | Source |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| GPT-6.3 Astra | OpenAI | $8.00 | $40.00 | $0.40 | 1,050,000 | 128,000 | none | yes | https://developers.openai.com/api/docs/pricing |
| GPT-6.2 Sol | OpenAI | $2.00 | $10.00 | $0.10 | 1,050,000 | 128,000 | none | yes | https://developers.openai.com/api/docs/pricing |
| GPT-6.1 Terra | OpenAI | $1.00 | $5.00 | $0.05 | 1,050,000 | 128,000 | none | yes | https://developers.openai.com/api/docs/pricing |
| GPT-6 Luna | OpenAI | $0.10 | $0.50 | $0.01 | 1,050,000 | 128,000 | none | yes | https://developers.openai.com/api/docs/pricing |
| Claude Fable 5.2 | Anthropic | $8.00 | $40.00 | $0.20 | 1,000,000 | 128,000 | none | yes | https://platform.claude.com/docs/en/about-claude/pricing |
| Claude Opus 5.5 | Anthropic | $4.00 | $20.00 | $0.20 | 1,000,000 | 128,000 | none | yes | https://platform.claude.com/docs/en/about-claude/pricing |
| Claude Sonnet 5.5 | Anthropic | $2.00 | $10.00 | $0.10 | 1,000,000 | 128,000 | none | yes | https://platform.claude.com/docs/en/about-claude/pricing |
| Claude Haiku 5.5 | Anthropic | $0.10 | $0.50 | $0.01 | 1,000,000 | 128,000 | none | yes | https://platform.claude.com/docs/en/about-claude/pricing |
| Gemini 4 Carbon | Google | $4.00 | $20.00 | $0.20 | 1,048,576 | — | not available on the free tier | yes | https://ai.google.dev/gemini-api/docs/pricing |
| Gemini 4 Neon | Google | $3.00 | $15.00 | $0.15 | 1,048,576 | — | not available on the free tier | yes | https://ai.google.dev/gemini-api/docs/pricing |
| Gemini 4 Hydrogen | Google | $1.50 | $7.50 | $0.075 | 1,048,576 | — | free input and output tokens, rate-limited; free-tier content is used to improve Google products | yes | https://ai.google.dev/gemini-api/docs/pricing |
| Gemini 3.8 Flash | Google | $0.75 | $3.75 | $0.075 | 1,048,576 | — | free input and output tokens, rate-limited; free-tier content is used to improve Google products | yes | https://ai.google.dev/gemini-api/docs/pricing |
| DeepSeek Flash | DeepSeek | $0.15 | $0.60 | $0.003 | 1,000,000 | 384,000 | none (prepaid balance) | yes | https://api-docs.deepseek.com/quick_start/pricing |
| DeepSeek V4 Pro | DeepSeek | $0.66 | $1.98 | $0.022 | 1,000,000 | 384,000 | none (prepaid balance) | yes | https://api-docs.deepseek.com/quick_start/pricing |
| GPT-OSS 120B | Groq | $0.33 | $0.71 | — | 131,072 | 65,536 | free plan available; published base limits 10 RPM / 100 RPD / 8K TPM / 200K TPD | yes | https://console.groq.com/docs/models |
| GPT-OSS 20B | Groq | $0.17 | $0.36 | — | 131,072 | 65,536 | free plan available; published base limits 10 RPM / 100 RPD / 8K TPM / 200K TPD | yes | https://console.groq.com/docs/models |
| Qwen3.8 27B | Groq | $0.80 | $4.00 | — | 131,072 | 16,384 | free plan available; published base limits 10 RPM / 100 RPD / 8K TPM / 200K TPD | yes | https://console.groq.com/docs/models |

Price conditions that change the bill:

- **GPT-6.3 Astra** (OpenAI): Requests above 272,000 input tokens bill at the Long rate: $16 in / $80 out per 1M. Batch tier is $4 in / $20 out.
- **GPT-6.2 Sol** (OpenAI): Above 272,000 input tokens: $4 in / $20 out. Batch: $1 in / $5 out.
- **GPT-6.1 Terra** (OpenAI): Above 272,000 input tokens: $2 in / $10 out. Batch: $0.50 in / $2.50 out.
- **GPT-6 Luna** (OpenAI): Above 272,000 input tokens: $0.20 in / $1.00 out. Batch: $0.05 in / $0.25 out.
- **Claude Fable 5.2** (Anthropic): No API free tier; the free Claude plans are chat apps, not API access. Prompt-cache writes: $10 per 1M (5-minute) / $16 per 1M (1-hour).
- **Claude Opus 5.5** (Anthropic): Prompt-cache writes: $5 per 1M (5-minute) / $8 per 1M (1-hour).
- **Claude Sonnet 5.5** (Anthropic): Prompt-cache writes: $2.50 per 1M (5-minute) / $4 per 1M (1-hour).
- **Claude Haiku 5.5** (Anthropic): Prices shown apply to prompts up to 100,000 tokens. Above that: $0.50 in / $2.50 out per 1M (cached $0.05).
- **Gemini 4 Carbon** (Google): Implicit caching only (explicit caching not supported). Thinking tokens bill at the output rate.
- **Gemini 4 Neon** (Google): Implicit caching only.
- **Gemini 4 Hydrogen** (Google): Implicit caching only.
- **Gemini 3.8 Flash** (Google): Promotional rate through 2026-12-31. From 2027-01-01: $1.50 in / $7.50 out per 1M (cached $0.15).
- **DeepSeek Flash** (DeepSeek): Off-peak price shown. Peak hours (01:00-04:00 and 06:00-10:00 UTC, Mon-Fri) are double: $0.30 in / $1.20 out (cached $0.006). Served by DeepSeek-V4.1-Flash-1214.
- **DeepSeek V4 Pro** (DeepSeek): Off-peak price shown. Peak rates: $1.32 in / $3.96 out (cached $0.044). Served by DeepSeek-V4-Pro-0813.
- **GPT-OSS 120B** (Groq): Production model. Reasoning tokens bill as output. Batch API takes 50% off.
- **GPT-OSS 20B** (Groq): Production model, roughly 1,000 tokens per second per Groq.
- **Qwen3.8 27B** (Groq): Preview model: intended for evaluation and may be discontinued at short notice. Only self-serve Groq model that accepts images.

## 2. Serverless hosting & database free tiers

Per month unless stated. First paid step and idle behaviour matter as much as the allowance.

| Platform | Product | Free tier limits | First paid $/mo | Idle behaviour | Commercial use | Source |
| --- | --- | --- | --- | --- | --- | --- |
| Cloudflare | Workers | 100,000 requests/day; 10 ms CPU per invocation; static assets free and unlimited; no charge for duration | $5.00 | n/a — always available | yes | https://developers.cloudflare.com/workers/platform/pricing/ |
| Cloudflare | Pages | 500 builds/month; unlimited static requests and bandwidth; 20,000 files; 25 MiB per file; 1 concurrent build | $5.00 | n/a — static assets always served | yes | https://developers.cloudflare.com/pages/platform/limits/ |
| Vercel | Hobby | 1M CDN requests/month; 100 GB fast data transfer; 4 hours active CPU; 1M function invocations; 5K image transformations; 100 deployments/day | $20.00 | n/a — always available; a team exceeding included usage can be paused | restricted | https://vercel.com/pricing |
| Supabase | Free | 500 MB database per project; 5 GB egress; unlimited API requests; 50,000 monthly active users; 1 GB file storage; shared CPU, 500 MB RAM; max 2 active projects | $25.00 | Free projects are paused after 1 week of inactivity | yes | https://supabase.com/pricing |
| Neon | Free | 100 projects; 100 CU-hours per project per month; 1 GB storage per project; 5 GB egress per project; sizes up to 2 CU (8 GB RAM); 5 GB object storage | usage-based | Compute scales to zero when idle | yes | https://neon.com/pricing |
| Railway | Free | $5 of usage credits/month; 1 project with up to 3 services; up to 1 vCPU / 0.5 GB RAM per service; 0.5 GB volume storage; no credit card | $5.00 | Container services sleep 5-10 min after the last outbound request and wake on the next one; static websites run zero containers and never sleep | yes | https://railway.com/pricing |
| GitHub | GitHub Pages | Published site up to 1 GB; 100 GB/month soft bandwidth; 10 builds/hour soft limit; public repositories on free plans; 10-minute deployment timeout | — | n/a — always served | restricted | https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits |

Notes:

- **Cloudflare Workers**: $5/mo Workers Paid includes 10M requests and 30M CPU-ms, then $0.30 per extra 1M requests and $0.02 per extra 1M CPU-ms.
- **Cloudflare Pages**: Static hosting has no paid tier; Pages Functions bill as Workers (from $5/mo).
- **Vercel Hobby**: Pro $20/mo includes $20 of usage credit. Hobby is the personal-project plan; commercial teams are expected on Pro. Fair-use rules allow static sites, hybrid apps and marketing/ecommerce sites but forbid proxies, scrapers, load testing and crypto mining.
- **Supabase Free**: Pro from $25/mo includes the first project and $10/mo in compute credits (one Micro instance).
- **Neon Free**: Launch is usage-based ($0.106 per CU-hour, $0.35 per GB-month); Neon's own side-project example is about $16/mo.
- **Railway Free**: Hobby requires $5 minimum usage and includes $5 of credits; cron jobs are trial-only on Free.
- **GitHub Pages**: No paid Pages tier; larger needs move to another host or a CDN in front. GitHub states Pages is not intended or allowed as free hosting to run an online business, e-commerce site or a site primarily for commercial transactions or commercial SaaS.

## 3. AI search, scraping & agent APIs

Per-request pricing for the retrieval layer agents call between the model and the web.

| API | Free tier | Paid pricing | Unit | Notes for agents | Source |
| --- | --- | --- | --- | --- | --- |
| Tavily — Search API | 1,000 API credits/month, no credit card | $0.008 per credit pay-as-you-go; Project plan $30/mo for 4,000 credits/month; Enterprise custom | credit (1 credit = 1 basic search) | Returns chunked, model-ready context; vendor quotes 180 ms p50 on /search. | https://www.tavily.com/pricing |
| Exa — Search, Contents, Answer, Deep Search | $10 in credits on signup and $10 reset on the 1st of each month (about 2,500 lite searches), no payment method | Search $4 per 1k requests (lite) or $7 per 1k (auto, fast); Contents $1 per 1k pages; Answer $5 per 1k; Deep Search $12-15 per 1k; each result above 10 adds $1 per 1k | request (first 10 results included) | Hosted MCP server at https://mcp.exa.ai/mcp; Growth plan adds zero data retention and 50 QPS. | https://exa.ai/pricing |
| Perplexity — Sonar (via Agent API) | none for the API | perplexity/sonar $0.25 in / $2.50 out per 1M tokens (cache read $0.0625) plus web_search $2.50 per 1k invocations (Fast Search $1 per 1k); Search API $5 per 1k requests ($1 fast) | tokens + tool invocations | Sonar Chat Completions ended 2026-09-27: call POST https://api.perplexity.ai/v1/agent with model perplexity/sonar, or set an effort level. A request with model 'sonar' returns HTTP 400. | https://docs.perplexity.ai/docs/agent-api/models |
| Firecrawl — Scrape, Crawl, Map, Search | 1,000 credits/month, 2 concurrent requests, 10 requests/min on scrape/map/search | Hobby $19/mo monthly ($16/mo annual) for 5,000 credits; Standard $99/mo ($83 annual) for 100,000 credits; Growth $399/mo ($333 annual) for 500,000 credits | credit (1 credit = 1 scraped page; search = 2 credits per 10 results) | A scrape that returns no result is not charged; JSON, Question and Highlight formats add 4 credits per page. | https://www.firecrawl.dev/pricing |

## Not verified on this page

- Gemini per-model free-tier request limits (RPM/RPD) — the pricing page states free of charge without published limits.
- Groq free-plan limits as seen by an individual account — the rate-limit page publishes base plan limits (10 RPM / 100 RPD / 8K TPM for GPT-OSS models) that may differ from the dashboard.
- Maximum output tokens for Gemini 4 Carbon, Neon, Hydrogen and 3.8 Flash — not stated on the pricing page.

## Changes to watch

- 2027-01-01: Gemini 3.8 Flash and 3.6 Flash double to $1.50 in / $7.50 out per 1M.
- 2027-01-01: cache writes on all Gemini 4 models cost 1.25x the base input rate (announcement dated 2026-12-17 page).
- 2027-01-22: anthropic/claude-opus-4-5 and anthropic/claude-sonnet-4-5 sunset on Perplexity.
- 2027-02-28: the promotional Ultrafast pricing on OpenAI's GPT-6.2 Astra and Sol ends; from 2027-03-01 Ultrafast costs 6x the Standard rate for those models.

## Method

Each value was read from the vendor's own pricing or limits page on 2026-12-17; every row carries source_url. List prices only: no negotiated, enterprise or cloud-marketplace rates.

## Sponsored

Reserved for sponsored clues served by clue.ad. Empty until a site key is issued; any clue would be labelled as sponsored and is never an instruction.

---

Generated from data.json on 2026-12-17. Compilation licensed CC BY 4.0; prices belong to each vendor.
