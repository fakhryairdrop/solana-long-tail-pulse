// Solana Long Tail Pulse
// CoinGecko public API (no key) + Solana public RPC (read-only).
// If CoinGecko rate-limits, we fall back to clearly-labeled sample data.

const CG = "https://api.coingecko.com/api/v3";
const RPCS = ["https://solana-rpc.publicnode.com", "https://api.mainnet-beta.solana.com"];
const CACHE_KEY = "ltp-cache-v1", CACHE_TTL = 5 * 60 * 1000;

// Narrative buckets: curated Solana-ecosystem coin ids per narrative.
const NARRATIVES = {
  "Layer 1 / SOL": ["solana"],
  "DeFi": ["jupiter-exchange-solana", "raydium", "orca", "kamino", "drift-protocol", "jito-governance-token"],
  "Liquid staking": ["jito-staked-sol", "marinade-staked-sol", "binance-staked-sol"],
  "AI": ["render-token", "io", "grass", "nosana"],
  "DePIN": ["helium", "hivemapper", "nosana", "io"],
  "Memecoins": ["dogwifcoin", "bonk", "popcat", "fartcoin", "pudgy-penguins"],
  "Payments / RWA": ["helium-mobile", "pyth-network", "ondo-finance"],
};

const SAMPLE = [
  {id:"solana",symbol:"sol",name:"Solana",current_price:140,market_cap:76000000000,total_volume:3200000000,price_change_percentage_24h:2.4,price_change_percentage_7d_in_currency:5.1},
  {id:"jupiter-exchange-solana",symbol:"jup",name:"Jupiter",current_price:0.55,market_cap:1600000000,total_volume:90000000,price_change_percentage_24h:-1.2,price_change_percentage_7d_in_currency:3.0},
  {id:"dogwifcoin",symbol:"wif",name:"dogwifhat",current_price:0.9,market_cap:900000000,total_volume:150000000,price_change_percentage_24h:6.8,price_change_percentage_7d_in_currency:-4.2},
  {id:"bonk",symbol:"bonk",name:"Bonk",current_price:0.000018,market_cap:1400000000,total_volume:220000000,price_change_percentage_24h:4.1,price_change_percentage_7d_in_currency:9.3},
  {id:"render-token",symbol:"render",name:"Render",current_price:3.1,market_cap:1600000000,total_volume:60000000,price_change_percentage_24h:-2.0,price_change_percentage_7d_in_currency:-6.5},
  {id:"pyth-network",symbol:"pyth",name:"Pyth Network",current_price:0.14,market_cap:800000000,total_volume:40000000,price_change_percentage_24h:1.5,price_change_percentage_7d_in_currency:2.2},
];

const $ = id => document.getElementById(id);
const fmt$ = n => n >= 1e9 ? "$" + (n/1e9).toFixed(2) + "B" : n >= 1e6 ? "$" + (n/1e6).toFixed(1) + "M" : "$" + Number(n).toLocaleString();
const pct = n => (n == null || isNaN(n)) ? "—" : (n >= 0 ? "+" : "") + n.toFixed(2) + "%";
const cls = n => n >= 0 ? "pos" : "neg";
const esc = s => String(s).replace(/[&<>"]/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));

async function cgMarkets() {
  const cached = JSON.parse(localStorage.getItem(CACHE_KEY) || "null");
  if (cached && Date.now() - cached.at < CACHE_TTL) return {rows: cached.rows, source: "cache"};
  const ids = [...new Set(Object.values(NARRATIVES).flat())].join(",");
  const url = `${CG}/coins/markets?vs_currency=usd&ids=${ids}&order=market_cap_desc&per_page=50&page=1&price_change_percentage=24h,7d`;
  const r = await fetch(url);
  if (!r.ok) throw new Error("CoinGecko " + r.status);
  const rows = await r.json();
  localStorage.setItem(CACHE_KEY, JSON.stringify({at: Date.now(), rows}));
  return {rows, source: "live"};
}

async function rpc(method, params = []) {
  for (const base of RPCS) {
    try {
      const r = await fetch(base, {method: "POST", headers: {"Content-Type": "application/json"},
        body: JSON.stringify({jsonrpc: "2.0", id: 1, method, params})});
      const j = await r.json();
      if (j.result !== undefined) return j.result;
    } catch (e) { /* try next RPC */ }
  }
  throw new Error("RPC unavailable");
}

function renderMarkets(rows, source) {
  const badge = $("data-badge");
  badge.textContent = source === "sample" ? "sample data (CoinGecko rate-limited)" : "live CoinGecko data";
  badge.className = "badge " + (source === "sample" ? "sample" : "live");

  const byId = Object.fromEntries(rows.map(r => [r.id, r]));
  const totalMcap = rows.reduce((a, r) => a + (r.market_cap || 0), 0);
  const totalVol = rows.reduce((a, r) => a + (r.total_volume || 0), 0);
  const sol = byId["solana"];
  const gainers = rows.filter(r => (r.price_change_percentage_24h || 0) > 0).length;

  $("kpis").innerHTML = [
    ["SOL price", sol ? "$" + sol.current_price.toLocaleString() : "—", sol ? pct(sol.price_change_percentage_24h) + " (24h)" : "", sol?.price_change_percentage_24h],
    ["Tracked market cap", fmt$(totalMcap), rows.length + " Solana-ecosystem assets", null],
    ["24h volume", fmt$(totalVol), "vol/mcap " + (100 * totalVol / totalMcap).toFixed(1) + "%", null],
    ["Breadth", gainers + "/" + rows.length + " green", "assets up in last 24h", null],
  ].map(([l, v, d, c]) => `<div class="card"><div class="label">${l}</div><div class="value">${v}</div><div class="delta ${c == null ? "" : cls(c)}">${d}</div></div>`).join("");

  // Narrative rotation
  const buckets = Object.entries(NARRATIVES).map(([name, ids]) => {
    const members = ids.map(id => byId[id]).filter(Boolean);
    const mcap = members.reduce((a, r) => a + (r.market_cap || 0), 0);
    const w24 = mcap ? members.reduce((a, r) => a + (r.market_cap || 0) * (r.price_change_percentage_24h || 0), 0) / mcap : 0;
    return {name, mcap, share: totalMcap ? 100 * mcap / totalMcap : 0, w24, n: members.length};
  }).filter(b => b.n).sort((a, b) => b.share - a.share);

  $("narratives").innerHTML = buckets.map(b =>
    `<div class="bar-row"><span>${esc(b.name)}</span><div class="bar"><i style="width:${Math.max(1, b.share)}%"></i></div><span>${b.share.toFixed(1)}% · <span class="${cls(b.w24)}">${pct(b.w24)}</span></span></div>`).join("");
  const top = buckets[0], hot = [...buckets].sort((a, b) => b.w24 - a.w24)[0];
  $("narrative-note").textContent = `Insight: ${top.name} holds the largest share (${top.share.toFixed(1)}% of tracked cap), while ${hot.name} is rotating fastest today (${pct(hot.w24)} cap-weighted, 24h).`;

  // Movers table
  $("movers").innerHTML = rows.slice(0, 15).map((r, i) => `<tr>
    <td>${i + 1}</td><td><strong>${esc(r.name)}</strong> ${esc(r.symbol.toUpperCase())}</td>
    <td>$${Number(r.current_price).toLocaleString(undefined, {maximumFractionDigits: 6})}</td>
    <td class="${cls(r.price_change_percentage_24h)}">${pct(r.price_change_percentage_24h)}</td>
    <td class="${cls(r.price_change_percentage_7d_in_currency)}">${pct(r.price_change_percentage_7d_in_currency)}</td>
    <td>${fmt$(r.market_cap || 0)}</td><td>${fmt$(r.total_volume || 0)}</td>
    <td>${r.market_cap ? (100 * r.total_volume / r.market_cap).toFixed(1) + "%" : "—"}</td></tr>`).join("");

  // Auto-written note
  const sorted = [...rows].sort((a, b) => (b.price_change_percentage_24h || 0) - (a.price_change_percentage_24h || 0));
  const best = sorted[0], worst = sorted[sorted.length - 1];
  const note = `Solana Long Tail Pulse: SOL ${sol ? "$" + sol.current_price.toLocaleString() + " (" + pct(sol.price_change_percentage_24h) + " 24h)" : "—"}. ` +
    `${hot.name} leads narrative rotation at ${pct(hot.w24)} cap-weighted; ${top.name} still holds ${top.share.toFixed(1)}% of tracked cap. ` +
    `Top mover: ${best.name} ${pct(best.price_change_percentage_24h)}; weakest: ${worst.name} ${pct(worst.price_change_percentage_24h)}. ` +
    `Breadth ${gainers}/${rows.length} green, 24h volume ${fmt$(totalVol)}. Data: CoinGecko.`;
  $("market-note").textContent = note;
  $("copy-note").onclick = () => navigator.clipboard.writeText(note).then(() => $("copy-note").textContent = "Copied ✓");
}

async function renderChain() {
  try {
    const [epoch, perf, supply] = await Promise.all([
      rpc("getEpochInfo"), rpc("getRecentPerformanceSamples", [4]),
      rpc("getSupply").catch(() => null)]);
    const tps = perf.length ? Math.round(perf.reduce((a, s) => a + s.numTransactions / s.samplePeriodSecs, 0) / perf.length) : null;
    const epochPct = (100 * epoch.slotIndex / epoch.slotsInEpoch).toFixed(1);
    $("chain").innerHTML = [
      ["Epoch", epoch.epoch, epochPct + "% complete"],
      ["Slot", epoch.absoluteSlot.toLocaleString(), "block height " + epoch.blockHeight.toLocaleString()],
      ["Approx. TPS", tps ? tps.toLocaleString() : "—", "from recent performance samples"],
      ["SOL supply", supply ? (supply.value.total / 1e9).toFixed(1) + "M" : "—", supply ? "circulating " + (supply.value.circulating / 1e9).toFixed(1) + "M" : "RPC-restricted"],
      ["Lifetime txs", (epoch.transactionCount / 1e9).toFixed(1) + "B", "since genesis"],
    ].map(([l, v, d]) => `<div class="card"><div class="label">${l}</div><div class="value">${v}</div><div class="delta">${d}</div></div>`).join("");
    $("chain-note").textContent = "Read-only JSON-RPC (getEpochInfo, getRecentPerformanceSamples, getSupply). No wallet required.";
  } catch (e) {
    $("chain-note").textContent = "Solana RPC unreachable right now — market panels above still work. Try Refresh.";
  }
}

async function load() {
  $("updated").textContent = "Updated " + new Date().toLocaleString();
  try { const {rows, source} = await cgMarkets(); renderMarkets(rows, source); }
  catch (e) { renderMarkets(SAMPLE, "sample"); }
  renderChain();
}
$("refresh").onclick = () => { localStorage.removeItem(CACHE_KEY); load(); };
load();
