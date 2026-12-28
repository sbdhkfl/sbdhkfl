#!/usr/bin/env node
// Generates the custom project cards used in the profile README.
// Run: node scripts/generate-cards.mjs
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'assets');
mkdirSync(OUT, { recursive: true });

const MONO = "'JetBrains Mono','SFMono-Regular',Consolas,'Liberation Mono',monospace";
const W = 480;
const H = 258;

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

function wrap(text, maxChars) {
  const words = text.split(/\s+/);
  const lines = [];
  let line = '';
  for (const word of words) {
    const next = line ? `${line} ${word}` : word;
    if (next.length > maxChars && line) {
      lines.push(line);
      line = word;
    } else {
      line = next;
    }
  }
  if (line) lines.push(line);
  return lines;
}

function card({ file, accent, accent2, kicker, title, status, desc, tags, url, urlNote, live = false }) {
  const lines = wrap(desc, 57);
  if (lines.length > 4) throw new Error(`${file}: description wraps to ${lines.length} lines (max 4): ${JSON.stringify(lines)}`);
  let tagX = 24;
  const tagEls = [];
  for (const tag of tags) {
    const width = Math.round(tag.length * 6.45 + 20);
    tagEls.push(
      `<rect x="${tagX}" y="184" width="${width}" height="24" rx="6" fill="${accent}" fill-opacity=".09" stroke="${accent}" stroke-opacity=".32"/>` +
      `<text x="${tagX + width / 2}" y="200" text-anchor="middle" font-family="${MONO}" font-size="10.5" fill="#cbd5e1">${esc(tag)}</text>`,
    );
    tagX += width + 7;
  }
  if (tagX > W - 20) throw new Error(`${file}: tags overflow (${tagX})`);

  const descEls = lines
    .map((line, i) => `<text x="24" y="${112 + i * 17}" font-family="${MONO}" font-size="12" fill="#9fb0c7">${esc(line)}</text>`)
    .join('\n    ');

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(title)} — ${esc(kicker)}">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#0b1320"/>
      <stop offset="1" stop-color="#060a12"/>
    </linearGradient>
    <radialGradient id="glow" cx="0.9" cy="0" r="0.8">
      <stop offset="0" stop-color="${accent}" stop-opacity=".24"/>
      <stop offset="1" stop-color="${accent}" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="glow2" cx="0" cy="1" r="0.7">
      <stop offset="0" stop-color="${accent2}" stop-opacity=".14"/>
      <stop offset="1" stop-color="${accent2}" stop-opacity="0"/>
    </radialGradient>
    <pattern id="grid" width="24" height="24" patternUnits="userSpaceOnUse">
      <path d="M24 0H0V24" fill="none" stroke="#7dd3fc" stroke-opacity=".055"/>
    </pattern>
    <clipPath id="clip"><rect x="0.75" y="0.75" width="${W - 1.5}" height="${H - 1.5}" rx="17"/></clipPath>
    <filter id="glowFilter" x="-40%" y="-40%" width="180%" height="180%">
      <feGaussianBlur stdDeviation="3.5" result="b"/>
      <feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge>
    </filter>
  </defs>

  <rect x="0.75" y="0.75" width="${W - 1.5}" height="${H - 1.5}" rx="17" fill="url(#bg)"/>
  <rect x="0.75" y="0.75" width="${W - 1.5}" height="${H - 1.5}" rx="17" fill="url(#glow)"/>
  <rect x="0.75" y="0.75" width="${W - 1.5}" height="${H - 1.5}" rx="17" fill="url(#glow2)"/>
  <rect x="0.75" y="0.75" width="${W - 1.5}" height="${H - 1.5}" rx="17" fill="url(#grid)"/>

  <g clip-path="url(#clip)">
    <rect x="-90" y="0" width="90" height="2" fill="${accent}" opacity=".9">
      <animate attributeName="x" values="-90;${W}" dur="5.5s" repeatCount="indefinite"/>
    </rect>
    <rect x="0" y="1" width="${W}" height="1" fill="${accent}" fill-opacity=".22"/>
  </g>

  <rect x="0.75" y="0.75" width="${W - 1.5}" height="${H - 1.5}" rx="17" fill="none" stroke="#1e293b" stroke-width="1.5"/>
  <rect x="0.75" y="0.75" width="${W - 1.5}" height="${H - 1.5}" rx="17" fill="none" stroke="${accent}" stroke-opacity=".2" stroke-width="1"/>

  <!-- kicker -->
  <circle cx="27" cy="31" r="3" fill="${accent}" filter="url(#glowFilter)"/>
  <text x="38" y="35" font-family="${MONO}" font-size="10.5" letter-spacing="1.8" fill="${accent}">${esc(kicker)}</text>

  <!-- status pill -->
  <g>
    <rect x="${W - 24 - (status.length * 6.5 + 36)}" y="19" width="${status.length * 6.5 + 36}" height="24" rx="12" fill="#0a101b" stroke="${live ? accent : '#334155'}" stroke-opacity="${live ? '.7' : '.7'}"/>
    <circle cx="${W - 24 - (status.length * 6.5 + 36) + 14}" cy="31" r="3.2" fill="${live ? accent : '#94a3b8'}">
      ${live ? '<animate attributeName="opacity" values="1;.25;1" dur="1.6s" repeatCount="indefinite"/>' : ''}
    </circle>
    <text x="${W - 24 - 14}" y="35" text-anchor="end" font-family="${MONO}" font-size="10" letter-spacing="1.2" fill="${live ? accent : '#94a3b8'}">${esc(status)}</text>
  </g>

  <!-- title -->
  <text x="24" y="82" font-family="${MONO}" font-size="27" font-weight="700" letter-spacing="0.4" fill="#f8fafc">${esc(title)}</text>
  <line x1="24" y1="94" x2="${W - 24}" y2="94" stroke="${accent}" stroke-opacity=".22" stroke-width="1"/>

  <!-- description -->
  <g>
    ${descEls}
  </g>

  <!-- tags -->
  <g>
    ${tagEls.join('\n    ')}
  </g>

  <!-- footer -->
  <line x1="24" y1="220" x2="${W - 24}" y2="220" stroke="#1e293b" stroke-width="1"/>
  <text x="24" y="241" font-family="${MONO}" font-size="11" fill="${accent}">${esc(url)}</text>
  <text x="${W - 24}" y="241" text-anchor="end" font-family="${MONO}" font-size="10.5" fill="#64748b">${esc(urlNote)}</text>
</svg>
`;
  writeFileSync(path.join(OUT, file), svg, 'utf8');
  console.log(`wrote assets/${file} (${lines.length} desc lines, tags end at ${tagX})`);
}

card({
  file: 'card-nighthawk.svg',
  accent: '#fbbf24',
  accent2: '#c8f560',
  kicker: 'PROJECT_01 // OPERATING SYSTEM',
  title: 'NIGHTHAWK OS',
  status: 'SHIPPED',
  desc: 'Linux-based cybersecurity OS for the Orange Pi Zero 3 (ARM64): Armbian + Debian 13 boot chain, Kali rolling security tooling, plus NIGHTHAWK SHADOW — a privacy edition for x86_64 with a fail-closed IP leak guard.',
  tags: ['Linux', 'Kali', 'Debian 13', 'Orange Pi', 'ARM64'],
  url: 'github.com/sbdhkfl/NIGHTHAWK-OS-RELEASE',
  urlNote: 'OS // 01',
  live: true,
});

card({
  file: 'card-jarvis.svg',
  accent: '#38bdf8',
  accent2: '#818cf8',
  kicker: 'PROJECT_02 // AI COCKPIT',
  title: 'JARVIS',
  status: 'v2.0.0',
  desc: 'Local-first AI cockpit (Mark VII): agent workspace, RAG answers with citations, memory vault, automations, artifacts, approval-gated tools, model compare and a single-file cockpit. 337 tests passing.',
  tags: ['Python', 'FastAPI', 'SQLite', 'SSE', 'Agents'],
  url: 'github.com/sbdhkfl/JARVIS',
  urlNote: 'AI // 02',
  live: true,
});

card({
  file: 'card-apex.svg',
  accent: '#a78bfa',
  accent2: '#38bdf8',
  kicker: 'PROJECT_03 // LOCAL-FIRST AI',
  title: 'APEX',
  status: 'v1.0.0',
  desc: 'Adaptive Performance Enhancement eXecution — local-first AI specialization for Windows. Electron + Ollama with 8 engines, 9 specialties, approval-gated tools, benchmarks and optional LoRA. No telemetry, no paid APIs.',
  tags: ['Electron', 'Ollama', 'Electron 39', 'RAG', 'LoRA'],
  url: 'github.com/sbdhkfl/APEX',
  urlNote: 'LOCAL // 03',
  live: true,
});

card({
  file: 'card-crawlhalo.svg',
  accent: '#c8f560',
  accent2: '#f7931a',
  kicker: 'PROJECT_04 // LIVE PRODUCT',
  title: 'CRAWLHALO',
  status: 'LIVE',
  desc: 'Pay-once technical SEO crawler: 42 checks, up to 1,000 pages, white-label reports and Bitcoin-verified lifetime licences. Free 5-page scan, one-time pricing from $29 — designed, built and shipped end to end.',
  tags: ['JavaScript', 'Cloudflare Workers', 'D1', 'Bitcoin'],
  url: 'sbdhkfl.github.io/crawlhalo  ↗',
  urlNote: 'LIVE // 04',
  live: true,
});

card({
  file: 'card-nook.svg',
  accent: '#f472b6',
  accent2: '#818cf8',
  kicker: 'PROJECT_05 // FULL-STACK PLATFORM',
  title: 'NOOK',
  status: 'ACTIVE',
  desc: 'Full-stack social media and messaging platform — social feed, real-time DMs and group chats, communities with roles and moderation, notifications, profiles and persistent PostgreSQL storage.',
  tags: ['TypeScript', 'PostgreSQL', 'Realtime', 'Full-stack'],
  url: 'github.com/sbdhkfl/NOOK',
  urlNote: 'SOCIAL // 05',
});

card({
  file: 'card-lab.svg',
  accent: '#2dd4bf',
  accent2: '#c8f560',
  kicker: 'PROJECT_06 // HARDWARE + AI TOOLKIT',
  title: 'THE LAB',
  status: 'ALWAYS ON',
  desc: 'A constantly growing fleet: Orange Pi + ESP32 hardware builds, local LLM runners on Kaggle, and zero-dependency JS tools for LLM context, prompt caching, grounding checks, secret scanning and agent-skill auditing.',
  tags: ['Orange Pi', 'ESP32', 'Kaggle', 'LLM Tools'],
  url: 'github.com/sbdhkfl?tab=repositories  »',
  urlNote: '30+ REPOS // 06',
  live: true,
});
