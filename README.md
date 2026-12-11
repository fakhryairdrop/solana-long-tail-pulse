# Solana Long Tail Pulse

A live analytics dashboard for the Superteam Earn **Long Tail: Analytics, Data & Media with CoinGecko Data** track.

**The insight:** price lists don't tell you where attention is rotating. This dashboard groups Solana-ecosystem assets into narratives (DeFi, liquid staking, AI, DePIN, memecoins, payments/RWA), shows each narrative's share of tracked market cap and its cap-weighted 24h momentum, and joins that with live Solana network health — so a reader can see *which story is winning and whether the chain is keeping up*, then copy an auto-written market note for X or a newsletter.

## Live demo
**Live app:** https://fakhryairdrop.github.io/solana-long-tail-pulse/

**Demo video (72s):** https://x.com/0xHumanID/status/2131279455419236560

## Run it (30 seconds, no keys, no build)
```bash
git clone https://github.com/fakhryairdrop/solana-long-tail-pulse.git
cd solana-long-tail-pulse
python3 -m http.server 8000
# open http://localhost:8000
```
Or deploy as-is to GitHub Pages / Netlify / Vercel — it is a static site (`index.html`, `styles.css`, `app.js`).

## How CoinGecko API is used
- `GET /api/v3/coins/markets?vs_currency=usd&ids=<solana-ecosystem ids>&price_change_percentage=24h,7d`
  drives every market panel: KPI cards (SOL price, tracked market cap, 24h volume, breadth),
  narrative-rotation bars (share of tracked cap + cap-weighted 24h change per narrative),
  the top-movers table (price, 24h/7d, market cap, volume, vol/mcap), and the auto-written market note.
- Public endpoint, no API key required. Responses are cached in `localStorage` for 5 minutes to respect
  rate limits; on HTTP 429/failure the UI falls back to a small, **clearly labeled sample dataset**
  ("sample data" badge) instead of breaking.
- With a complimentary Analyst key, set it via `.env` (see `.env.example`) and point `CG` in `app.js`
  at the pro endpoint — never commit a real key.
- Attribution: "Market data by CoinGecko API" in the footer, per CoinGecko's attribution guide.

## How Solana is used
- Read-only JSON-RPC against public Solana mainnet endpoints (with automatic failover):
  `getEpochInfo` (epoch, slot, block height, lifetime transactions),
  `getRecentPerformanceSamples` (approximate TPS), `getSupply` (total/circulating SOL).
- This is meaningful on-chain integration, not decoration: narrative momentum is only actionable if the
  network is healthy, so chain health sits next to market rotation on the same screen.
- No wallet connection, signing, or transactions — safe for any visitor.

## Architecture
```
index.html  – layout & panels
styles.css  – dark dashboard theme, responsive
app.js      – CoinGecko fetch + cache + sample fallback,
              narrative bucketing & cap-weighted momentum,
              Solana RPC failover, auto-written market note
```
No framework, no build step, no backend — a judge can run it from this README.

## Screenshots
![Dashboard overview](assets/screenshot-overview.png)

![Full dashboard](assets/screenshot-full.png)

## Built during the hackathon
Built from scratch during the Long Tail hackathon (December 2026) for this track.

## Demo video
Watch the 72-second demo: https://x.com/0xHumanID/status/2131279455419236560 (`DEMO-SCRIPT.md` has the narration script).
