#!/usr/bin/env node
// Generates assets/stats.svg from live GitHub API data for sbdhkfl.
// Runs locally (set GITHUB_TOKEN to a token for higher rate limits) and in the
// "Update profile telemetry" GitHub Actions workflow.
import { writeFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const USER = process.env.PROFILE_USER || 'sbdhkfl';
const TOKEN = process.env.GITHUB_TOKEN || '';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ASSETS = path.join(ROOT, 'assets');
mkdirSync(ASSETS, { recursive: true });

const MONO = "'JetBrains Mono','SFMono-Regular',Consolas,'Liberation Mono',monospace";
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

function apiHeaders() {
  const headers = { Accept: 'application/vnd.github+json', 'User-Agent': `${USER}-profile-telemetry` };
  if (TOKEN) headers.Authorization = `Bearer ${TOKEN}`;
  return headers;
}

async function fetchJson(url, options = {}) {
  const res = await fetch(url, { ...options, headers: { ...apiHeaders(), ...(options.headers || {}) } });
  if (!res.ok) throw new Error(`GitHub API ${res.status} for ${url}: ${(await res.text()).slice(0, 200)}`);
  return res.json();
}

async function fetchAllRepos() {
  const repos = [];
  for (let page = 1; page <= 5; page += 1) {
    const batch = await fetchJson(`https://api.github.com/users/${USER}/repos?per_page=100&page=${page}&type=owner&sort=pushed`);
    if (!Array.isArray(batch)) throw new Error('Unexpected repos response');
    repos.push(...batch);
    if (batch.length < 100) break;
  }
  return repos;
}

async function fetchContributions() {
  if (!TOKEN) return null;
  try {
    const data = await fetchJson('https://api.github.com/graphql', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        query: 'query($login:String!){ user(login:$login){ contributionsCollection { contributionCalendar { totalContributions } } } }',
        variables: { login: USER },
      }),
    });
    if (data.errors) return null;
    return data.data?.user?.contributionsCollection?.contributionCalendar?.totalContributions ?? null;
  } catch {
    return null;
  }
}

const LANG_COLORS = {
  Python: '#facc15',
  JavaScript: '#fde047',
  TypeScript: '#38bdf8',
  Shell: '#4ade80',
  'Jupyter Notebook': '#fb923c',
  HTML: '#f87171',
  CSS: '#a78bfa',
  C: '#94a3b8',
  'C++': '#f472b6',
  Rust: '#fb7185',
  Go: '#22d3ee',
  Java: '#f97316',
  default: '#94a3b8',
};

const [user, repos, contributions] = await Promise.all([
  fetchJson(`https://api.github.com/users/${USER}`),
  fetchAllRepos(),
  fetchContributions(),
]);

const now = new Date();
const original = repos.filter((r) => !r.fork && r.name.toLowerCase() !== USER.toLowerCase());
const totalStars = original.reduce((sum, r) => sum + (r.stargazers_count || 0), 0);
const cutoff = now.getTime() - 45 * 24 * 3600 * 1000;
const activeBuilds = original.filter((r) => new Date(r.pushed_at || r.updated_at || 0).getTime() >= cutoff).length;
const langCounts = new Map();
for (const repo of original) {
  if (!repo.language) continue;
  langCounts.set(repo.language, (langCounts.get(repo.language) || 0) + 1);
}
const languages = [...langCounts.entries()]
  .map(([name, count]) => ({ name, count, pct: count / original.length }))
  .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
const topLangs = languages.slice(0, 5);
const maxLangCount = Math.max(1, ...topLangs.map((l) => l.count));
const totalTagged = languages.reduce((sum, l) => sum + l.count, 0) || 1;

const fmt = (n) => (n === null || n === undefined ? '—' : Number(n).toLocaleString('en-US'));
const metrics = [
  { label: 'ORIGINAL REPOS', value: fmt(original.length), accent: '#c8f560' },
  { label: 'STARS EARNED', value: fmt(totalStars), accent: '#f7931a' },
  { label: 'CONTRIBUTIONS · 1Y', value: fmt(contributions), accent: '#38bdf8' },
  { label: 'ACTIVE BUILDS · 45D', value: fmt(activeBuilds), accent: '#a78bfa' },
];

const W = 920;
const H = 240;
const metricEls = metrics
  .map((m, i) => {
    const x = i % 2 === 0 ? 28 : 242;
    const y = i < 2 ? 54 : 136;
    return `<g>
    <rect x="${x}" y="${y}" width="202" height="74" rx="12" fill="#0a111d" fill-opacity=".8" stroke="#1e293b"/>
    <rect x="${x}" y="${y + 14}" width="3" height="46" rx="1.5" fill="${m.accent}" fill-opacity=".9"/>
    <text x="${x + 18}" y="${y + 42}" font-family="${MONO}" font-size="31" font-weight="700" fill="#f8fafc">${esc(m.value)}</text>
    <text x="${x + 18}" y="${y + 61}" font-family="${MONO}" font-size="9.8" letter-spacing="1.3" fill="${m.accent}">${esc(m.label)}</text>
  </g>`;
  })
  .join('\n  ');

const langEls = topLangs
  .map((l, i) => {
    const color = LANG_COLORS[l.name] || LANG_COLORS.default;
    const y = 94 + i * 27;
    const barW = Math.max(18, Math.round((l.count / maxLangCount) * 406));
    const pct = Math.round((l.count / totalTagged) * 100);
    return `<g>
    <text x="486" y="${y}" font-family="${MONO}" font-size="11.5" fill="#cbd5e1">${esc(l.name)}</text>
    <text x="892" y="${y}" text-anchor="end" font-family="${MONO}" font-size="10.5" fill="#64748b">${l.count} ${l.count === 1 ? 'repo' : 'repos'} · ${pct}%</text>
    <rect x="486" y="${y + 6}" width="406" height="6" rx="3" fill="#152033"/>
    <rect x="486" y="${y + 6}" width="0" height="6" rx="3" fill="${color}" fill-opacity=".9">
      <animate attributeName="width" from="0" to="${barW}" dur="1.3s" begin="${(i * 0.12).toFixed(2)}s" fill="freeze"/>
    </rect>
  </g>`;
  })
  .join('\n  ');

const syncDate = now.toISOString().slice(0, 10);
const aria = `GitHub telemetry for ${USER}: ${original.length} original repositories, ${totalStars} stars, ${contributions ?? 'unknown'} contributions in the last year, ${activeBuilds} active builds in the last 45 days.`;
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(aria)}">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#0b1320"/>
      <stop offset="1" stop-color="#060a12"/>
    </linearGradient>
    <radialGradient id="glowL" cx="0" cy="1" r="0.8">
      <stop offset="0" stop-color="#c8f560" stop-opacity=".16"/>
      <stop offset="1" stop-color="#c8f560" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="glowR" cx="1" cy="0" r="0.8">
      <stop offset="0" stop-color="#38bdf8" stop-opacity=".18"/>
      <stop offset="1" stop-color="#38bdf8" stop-opacity="0"/>
    </radialGradient>
    <pattern id="grid" width="24" height="24" patternUnits="userSpaceOnUse">
      <path d="M24 0H0V24" fill="none" stroke="#7dd3fc" stroke-opacity=".055"/>
    </pattern>
    <clipPath id="clip"><rect x="0.75" y="0.75" width="${W - 1.5}" height="${H - 1.5}" rx="17"/></clipPath>
    <filter id="dotGlow" x="-150%" y="-150%" width="400%" height="400%">
      <feGaussianBlur stdDeviation="3" result="b"/>
      <feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge>
    </filter>
  </defs>

  <rect x="0.75" y="0.75" width="${W - 1.5}" height="${H - 1.5}" rx="17" fill="url(#bg)"/>
  <rect x="0.75" y="0.75" width="${W - 1.5}" height="${H - 1.5}" rx="17" fill="url(#glowL)"/>
  <rect x="0.75" y="0.75" width="${W - 1.5}" height="${H - 1.5}" rx="17" fill="url(#glowR)"/>
  <rect x="0.75" y="0.75" width="${W - 1.5}" height="${H - 1.5}" rx="17" fill="url(#grid)"/>

  <g clip-path="url(#clip)">
    <rect x="-100" y="0" width="100" height="2" fill="#c8f560" opacity=".9">
      <animate attributeName="x" values="-100;${W}" dur="6s" repeatCount="indefinite"/>
    </rect>
    <rect x="0" y="1" width="${W}" height="1" fill="#38bdf8" fill-opacity=".2"/>
  </g>

  <rect x="0.75" y="0.75" width="${W - 1.5}" height="${H - 1.5}" rx="17" fill="none" stroke="#1e293b" stroke-width="1.5"/>

  <!-- header -->
  <circle cx="31" cy="29" r="3.4" fill="#c8f560" filter="url(#dotGlow)">
    <animate attributeName="opacity" values="1;.25;1" dur="1.8s" repeatCount="indefinite"/>
  </circle>
  <text x="43" y="33" font-family="${MONO}" font-size="11.5" letter-spacing="2" fill="#c8f560">// SYSTEM TELEMETRY</text>
  <text x="892" y="33" text-anchor="end" font-family="${MONO}" font-size="9.8" letter-spacing="1.2" fill="#64748b">LIVE FROM GITHUB API · SYNCED ${syncDate}</text>

  <!-- metrics -->
  ${metricEls}

  <!-- divider -->
  <line x1="464" y1="52" x2="464" y2="214" stroke="#1e293b" stroke-width="1"/>

  <!-- languages -->
  <text x="486" y="60" font-family="${MONO}" font-size="10.5" letter-spacing="1.8" fill="#38bdf8">PRIMARY LANGUAGES <tspan fill="#64748b">// ORIGINAL REPOS</tspan></text>
  ${langEls}

  <!-- footer -->
  <text x="28" y="228" font-family="${MONO}" font-size="9.2" letter-spacing="1.1" fill="#475569">${esc(USER.toUpperCase())} // NIGHTHAWK LAB · ${user.public_repos} PUBLIC REPOS INCL. FORKS · EST. ${new Date(user.created_at).getFullYear()}</text>
</svg>
`;

writeFileSync(path.join(ASSETS, 'stats.svg'), svg, 'utf8');
console.log(`wrote assets/stats.svg — repos=${original.length} stars=${totalStars} contributions=${contributions ?? 'n/a'} active=${activeBuilds} langs=${topLangs.map((l) => `${l.name}:${l.count}`).join(', ')}`);
