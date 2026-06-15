# Offset Benefit Calculator

Static site (no build step) comparing Australian mortgage offset accounts vs saving/investing vs simplified debt recycling.

## Run locally

```bash
npx --yes serve .
```

Open the URL shown (e.g. http://localhost:3000). Do not open `index.html` directly — some browsers block scripts on `file://`.

## Deploy to GitHub Pages

Project site URL:

```text
https://lachlanallison.github.io/offset-benefit-calculator/
```

1. Push this repo to `github.com/lachlanallison/offset-benefit-calculator`
2. Settings → Pages → Deploy from branch `main`, folder `/ (root)`
3. Confirm canonical URLs in `index.html` match your Pages URL

## Scenarios modelled

| Scenario | What it assumes |
|----------|-----------------|
| **Offset** | Extra cash in offset; repayments unchanged → less interest, faster payoff |
| **Save / invest (taxed)** | Same cash invested; loan unchanged; gross return taxed at effective marginal rate |
| **Debt recycling** | Same investment balance; gross returns; interest on borrowed portion deductible at effective rate |

## Defaults (adjust in UI)

- $600,000 loan, 6% p.a., 25 years remaining
- $0 existing offset
- 7% gross investment return
- 30% + 2% Medicare effective rate
- Lump sum presets: $1, $100, $1,000

## Disclaimer

Estimates only — not financial or tax advice. Simplified monthly model; confirm with your lender and a registered tax agent.
