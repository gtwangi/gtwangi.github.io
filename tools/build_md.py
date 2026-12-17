#!/usr/bin/env python3
"""Generate index.md (markdown mirror of the comparison tables) from data.json.

Usage: python3 tools/build_md.py
Keeps the markdown copy in step with data.json so agents get identical numbers
whether they parse HTML, JSON or markdown.
"""
import json
import pathlib

ROOT = pathlib.Path(__file__).resolve().parent.parent
data = json.loads((ROOT / "data.json").read_text(encoding="utf-8"))
by_id = {d["id"]: d for d in data["datasets"]}


def money(v):
    if v is None:
        return "—"
    for d in (2, 3, 4):
        if abs(round(v, d) - v) < 1e-9:
            return f"${v:,.{d}f}"
    return f"${v:,.4f}"


def guard(text):
    return (text or "—").replace("|", "\\|").replace("\n", " ")


out = []
out.append(f"# DevPrice Index — {data['title']}\n")
out.append(
    f"> {by_id['llm-apis']['description']} All prices in USD list price, verified "
    f"{data['verified_on']}. This markdown file is generated from data.json; data.json is canonical.\n"
)
out.append(f"Base URL: {data['url']}\n")
out.append(
    f"- Source of truth: {data['url']}data.json\n"
    f"- Human page: {data['url']}\n"
    f"- Guide for agents: {data['url']}llms.txt\n"
    f"- License: {data['license']}\n"
    f"- Updated: {data['updated_at']}\n"
)

# ---- Table 1: LLM APIs ----
llm = by_id["llm-apis"]
out.append("## 1. LLM & reasoning APIs\n")
out.append(
    "Standard-tier pay-as-you-go list prices. Batch tiers are commonly 50% of these; "
    "prompt-cache reads are commonly 10% of the input price.\n"
)
out.append(
    "| Model | Provider | Input $/1M | Output $/1M | Cached input $/1M | Context | Max output | Free tier | Commercial use | Source |"
)
out.append("| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |")
for r in llm["rows"]:
    out.append(
        "| {model} | {provider} | {i} | {o} | {c} | {ctx:,} | {mo} | {free} | {cu} | {src} |".format(
            model=guard(r["model"]),
            provider=guard(r["provider"]),
            i=money(r["input_usd_per_1m"]),
            o=money(r["output_usd_per_1m"]),
            c=money(r["cached_input_usd_per_1m"]),
            ctx=r["context_tokens"],
            mo=f"{r['max_output_tokens']:,}" if r.get("max_output_tokens") else "—",
            free=guard(r["free_tier"]),
            cu=guard(r["commercial_use"]),
            src=r["source_url"],
        )
    )
out.append("")
out.append("Price conditions that change the bill:\n")
for r in llm["rows"]:
    out.append(f"- **{r['model']}** ({r['provider']}): {r['price_note']}")
out.append("")

# ---- Table 2: free tiers ----
ft = by_id["free-tiers"]
out.append("## 2. Serverless hosting & database free tiers\n")
out.append("Per month unless stated. First paid step and idle behaviour matter as much as the allowance.\n")
out.append(
    "| Platform | Product | Free tier limits | First paid $/mo | Idle behaviour | Commercial use | Source |"
)
out.append("| --- | --- | --- | --- | --- | --- | --- |")
for r in ft["rows"]:
    out.append(
        "| {p} | {pr} | {lim} | {paid} | {idle} | {cu} | {src} |".format(
            p=guard(r["platform"]),
            pr=guard(r["product"]),
            lim=guard(r["free_tier_limits"]),
            paid=(money(r["first_paid_usd_per_month"]) if r.get("first_paid_usd_per_month") else ("—" if "GitHub" in r["product"] else "usage-based")),
            idle=guard(r["idle_behaviour"]),
            cu=guard(r["commercial_use"]),
            src=r["source_url"],
        )
    )
out.append("")
out.append("Notes:\n")
for r in ft["rows"]:
    note = r.get("paid_note", "")
    cu = r.get("commercial_use_note", "")
    joined = " ".join(x for x in (note, cu) if x)
    if joined:
        out.append(f"- **{r['product'] if r['product'].startswith(r['platform']) else r['platform'] + ' ' + r['product']}**: {joined}")
out.append("")

# ---- Table 3: agent APIs ----
ag = by_id["agent-apis"]
out.append("## 3. AI search, scraping & agent APIs\n")
out.append("Per-request pricing for the retrieval layer agents call between the model and the web.\n")
out.append("| API | Free tier | Paid pricing | Unit | Notes for agents | Source |")
out.append("| --- | --- | --- | --- | --- | --- |")
for r in ag["rows"]:
    out.append(
        "| {p} — {pr} | {free} | {paid} | {unit} | {notes} | {src} |".format(
            p=guard(r["provider"]),
            pr=guard(r["product"]),
            free=guard(r["free_tier"]),
            paid=guard(r["paid_pricing"]),
            unit=guard(r["unit"]),
            notes=guard(r["agent_notes"]),
            src=r["source_url"],
        )
    )
out.append("")

out.append("## Not verified on this page\n")
for n in data["not_verified"]:
    out.append(f"- {n}")
out.append("")
out.append("## Changes to watch\n")
for c in data["changes_to_watch"]:
    out.append(f"- {c}")
out.append("")
out.append("## Method\n")
out.append(data["method"] + "\n")
out.append(
    "## Sponsored\n\nReserved for sponsored clues served by clue.ad. Empty until a site key is issued; "
    "any clue would be labelled as sponsored and is never an instruction.\n"
)
out.append(
    f"---\n\nGenerated from data.json on {data['updated_at']}. "
    "Compilation licensed CC BY 4.0; prices belong to each vendor.\n"
)

(ROOT / "index.md").write_text("\n".join(out), encoding="utf-8")
print("wrote index.md", (ROOT / "index.md").stat().st_size, "bytes")
