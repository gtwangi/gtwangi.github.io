# DevPrice Index

**AI API, LLM & Cloud Free Tier Comparison 2026** — a fast, static comparison hub built to be read by AI agents as much as by people.

Live: <https://gtwangi.github.io/dev-pricing-index/>

## What this is

A dated snapshot of list prices and free-tier limits for the platforms developers and agents wire together:

| Table | Covers |
| --- | --- |
| [LLM & reasoning APIs](https://gtwangi.github.io/dev-pricing-index/#llm-apis) | OpenAI GPT-6.x, Anthropic Claude 5.x, Google Gemini 4 / 3.8, DeepSeek V4, Groq (GPT-OSS, Qwen) — input/output price per 1M tokens, context window, free tier, commercial use |
| [Serverless hosting & databases](https://gtwangi.github.io/dev-pricing-index/#free-tiers) | Cloudflare Workers & Pages, Vercel Hobby, Supabase, Neon, Railway, GitHub Pages — free allowances, first paid step, idle behaviour, commercial-use terms |
| [AI search, scraping & agent APIs](https://gtwangi.github.io/dev-pricing-index/#agent-apis) | Tavily, Exa, Perplexity Sonar (Agent API), Firecrawl — free credits and per-request pricing |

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

## clue.ad integration (pending keys)

`clue.ad` is the ad network for AI agents: a labelled, sponsored clue travels with a page only when an agent (not a human) reads it, and the publisher keeps 65%.

Two placeholders are already in `index.html`:

- **Ownership verification** — a commented `<meta name="clue-site-verification" content="site_YOUR_KEY">` block in `<head>`.
- **JS tag** — the clue.ad snippet in a comment in `<head>`, with its mount point `<div data-clue-slot></div>` already positioned before `</main>`:

```html
<script async src="https://clue.ad/tag.js"
        data-site="site_YOUR_KEY" data-unit="unit_YOUR_UNIT"
        data-lang="auto" data-max="2"></script>
```

To activate: register the site at <https://clue.ad> as a publisher, copy the verification meta tag and the site/unit keys from the console, replace the placeholders, uncomment the tag, push. `llms.txt` already carries the `## Sponsored` section pointing at `https://clue.ad/v1/serve?site=...&unit=...&format=llms` with `site_YOUR_KEY` / `unit_YOUR_UNIT` placeholders to swap in at the same time.

## License

Compilation: CC BY 4.0. Prices belong to each vendor and are reproduced for comparison; always re-check the linked source page before you buy.
