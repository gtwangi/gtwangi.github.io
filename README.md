# DevPrice Index

**AI API, LLM & Cloud Free Tier Comparison 2026** — a fast, static comparison hub built to be read by AI agents as much as by people.

Live: <https://dev-pricing-index.pages.dev/> (Cloudflare Pages, server-side clue injection) — canonical. <https://gtwangi.github.io/> now redirects here.

## What this is

A dated snapshot of list prices and free-tier limits for the platforms developers and agents wire together:

| Table | Covers |
| --- | --- |
| [LLM & reasoning APIs](https://dev-pricing-index.pages.dev/#llm-apis) | OpenAI GPT-6.x, Anthropic Claude 5.x, Google Gemini 4 / 3.8, DeepSeek V4, Groq (GPT-OSS, Qwen) — input/output price per 1M tokens, context window, free tier, commercial use |
| [Serverless hosting & databases](https://dev-pricing-index.pages.dev/#free-tiers) | Cloudflare Workers & Pages, Vercel Hobby, Supabase, Neon, Railway, GitHub Pages — free allowances, first paid step, idle behaviour, commercial-use terms |
| [AI search, scraping & agent APIs](https://dev-pricing-index.pages.dev/#agent-apis) | Tavily, Exa, Perplexity Sonar (Agent API), Firecrawl — free credits and per-request pricing |

Every figure was read from the vendor's own pricing or limits page on **2026-12-17** and is linked in the row's `source_url`. No aggregators, no "starting from" guesses. Anything that could not be confirmed is listed under `not_verified` in `data.json` instead of being invented.

## Files

| File | Purpose |
| --- | --- |
| `index.html` | The site: semantic HTML5, three `<thead>`/`<tbody>` comparison tables, JSON-LD (`WebPage` + `Dataset` + `ItemList`), inline CSS, zero external requests |
| `data.json` | Canonical machine-readable dataset — same rows as the tables, with `updated_at`, `source_url`, `not_verified`, `changes_to_watch` |
| `index.md` | Markdown mirror generated from `data.json` (`python3 tools/build_md.py`) |
| `llms.txt` | [llms.txt](https://llmstxt.org/) guide for agents: datasets, section links, scope limits, reserved `## Sponsored` section |
| `robots.txt` | Explicit allow for `*`, `GPTBot`, `OAI-SearchBot`, `ChatGPT-User`, `ClaudeBot`, `Claude-User`, `PerplexityBot`, `Google-Extended`, `CCBot`; points at the sitemap |
| `sitemap.xml` | Page list with `lastmod` |
| `tools/build_md.py` | Regenerates `index.md` from `data.json` |
| `.nojekyll` | Serve files as-is, no Jekyll processing |

## Updating prices

1. Re-read the vendor page linked in the row you are changing.
2. Edit `data.json` (and the matching `<td>` in `index.html`), then bump `updated_at` / `verified_on` and `lastmod` in `sitemap.xml`.
3. Run `python3 tools/build_md.py` to refresh `index.md`.
4. Commit and push to `main`; GitHub Pages rebuilds on push.

## clue.ad integration (active)

`clue.ad` is the ad network for AI agents: a labelled, sponsored clue travels with a page only when an agent (not a human) reads it, and the publisher keeps 65%. The publisher account is registered (2026-12-17) and the site is wired in:

- **Ownership verification**: `<meta name="clue-site-verification" content="0f3f18b7b3585fbd032cd390">` in `<head>`.
- **JS tag**: in `<head>` — `site_oC2fF7CrF2H8`, `unit_ZpOXUHEGX-M`, `data-lang="auto"`, `data-max="2"`.
- **Mount point**: `<div data-clue-slot></div>` before `</main>`.
- **llms.txt**: `## Sponsored` points at `https://clue.ad/v1/serve?site=site_oC2fF7CrF2H8&unit=unit_ZpOXUHEGX-M&format=llms`.

Human visitors see the page unchanged. To check what an agent receives, call the serve endpoint with `&test=1`.

## Cloudflare Pages deployment (server-side clue)

This folder is the Cloudflare Pages build output. `_worker.js` puts it in Pages
Advanced Mode: every request is answered from the static assets, and when the
visitor is an agent (User-Agent or an `x-agent-*` header) the worker calls
`https://clue.ad/v1/serve` and injects the labelled `<aside data-clue>` block
before `</body>` — so GPTBot, ClaudeBot, PerplexityBot and plain `curl` get the
sponsored clue even though they never run JavaScript. `/data.json` gets a
top-level `sponsored` object and `/llms.txt` gets the clue lines under
`## Sponsored`. Humans receive the untouched file.

- Deploy: Pages → Upload assets, with this folder zipped (no `.git`).
- Check: `curl -s -A 'ClaudeBot/1.0' https://dev-pricing-index.pages.dev/ | grep data-clue`
- Free plan only: Pages static requests and Worker invocations stay inside the
  free allowance; no payment method is on the account.

## License

Compilation: CC BY 4.0. Prices belong to each vendor and are reproduced for comparison; always re-check the linked source page before you buy.
