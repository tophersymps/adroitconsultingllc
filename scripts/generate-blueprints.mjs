#!/usr/bin/env node
/**
 * Generate the 3 executive 3-page Adroit Consulting PDF blueprints in public/resources/
 * using local Chrome or Edge headless PDF printing from print-calibrated HTML + inline SVGs.
 *
 * Usage:
 *   node scripts/generate-blueprints.mjs
 */

import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, "..");
const OUT_DIR = path.join(REPO_ROOT, "public", "resources");
const LOGO_DARKBG_SVG_PATH = path.join(REPO_ROOT, "public", "adroit-logo-fullcolor-darkbg.svg");
const LOGO_FALLBACK_PNG_PATH = path.join(REPO_ROOT, "public", "adroit-logo-fullcolor-128.png");

function resolveBrowserBinary() {
  const candidates = [
    process.env.BLUEPRINT_PDF_BROWSER,
    "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
    "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
    "C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe",
    "/usr/bin/google-chrome",
    "/usr/bin/chromium",
    "/usr/bin/chromium-browser",
  ].filter(Boolean);

  for (const bin of candidates) {
    if (fs.existsSync(bin)) return bin;
  }
  throw new Error(
    "No headless Chrome or Edge binary found. Set BLUEPRINT_PDF_BROWSER to generate blueprint PDFs.",
  );
}

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

function getLogoDataUri() {
  if (fs.existsSync(LOGO_DARKBG_SVG_PATH)) {
    const svg = fs.readFileSync(LOGO_DARKBG_SVG_PATH, "utf8");
    const match = svg.match(/href="(data:image\/png;base64,[^"]+)"/);
    if (match?.[1]) {
      return match[1];
    }
    return `data:image/svg+xml;base64,${Buffer.from(svg, "utf8").toString("base64")}`;
  }
  const buf = fs.readFileSync(LOGO_FALLBACK_PNG_PATH);
  return `data:image/png;base64,${buf.toString("base64")}`;
}

const SHARED_CSS = `
  @page {
    size: letter;
    margin: 0;
  }
  * {
    box-sizing: border-box;
    -webkit-print-color-adjust: exact !important;
    print-color-adjust: exact !important;
  }
  html, body {
    margin: 0;
    padding: 0;
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
    color: #1E293B;
    background: #FFFFFF;
  }
  .page {
    width: 8.5in;
    height: 11in;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    page-break-after: always;
    overflow: hidden;
    background: #FFFFFF;
  }
  .page:last-child {
    page-break-after: auto;
  }
  .page-inner {
    padding: 0.34in 0.48in 0.28in 0.48in;
    flex: 1;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
  }
  .page-body {
    padding: 0.20in 0.48in 0.28in 0.48in;
    flex: 1;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
  }
  .stack {
    display: flex;
    flex-direction: column;
    gap: 11px;
  }
  .stack-sm {
    display: flex;
    flex-direction: column;
    gap: 8px;
  }

  /* Cover Banner (Page 1 Full-Bleed Navy) */
  .cover-banner {
    position: relative;
    background: #0B1D3A;
    color: #FFFFFF;
    border-top: 4px solid #C8102E;
    padding: 0.28in 0.48in 0.24in 0.48in;
    overflow: hidden;
  }
  .cover-grid-bg {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    pointer-events: none;
  }
  .cover-content {
    position: relative;
    z-index: 1;
  }
  .cover-top {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    padding-bottom: 12px;
    border-bottom: 1px solid rgba(255, 255, 255, 0.14);
  }
  .cover-brand {
    display: flex;
    align-items: center;
    gap: 10px;
  }
  .cover-brand img {
    width: 36px;
    height: 36px;
    display: block;
    border-radius: 4px;
  }
  .brand-name {
    font-size: 11px;
    font-weight: 700;
    letter-spacing: 0.15em;
    text-transform: uppercase;
    color: #FFFFFF;
  }
  .brand-sub {
    font-family: SFMono-Regular, Consolas, "Liberation Mono", Menlo, monospace;
    font-size: 8.5px;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    color: #9FB3CC;
    margin-top: 2px;
  }
  .pill-row {
    display: flex;
    align-items: center;
    gap: 6px;
    flex-wrap: wrap;
    justify-content: flex-end;
  }
  .meta-pill {
    font-family: SFMono-Regular, Consolas, "Liberation Mono", Menlo, monospace;
    font-size: 8px;
    font-weight: 600;
    letter-spacing: 0.07em;
    text-transform: uppercase;
    color: #E2E8F0;
    background: rgba(255, 255, 255, 0.08);
    border: 1px solid rgba(255, 255, 255, 0.18);
    border-radius: 3px;
    padding: 3px 7px;
  }
  .meta-pill.accent {
    background: rgba(200, 16, 46, 0.24);
    border-color: rgba(200, 16, 46, 0.65);
    color: #FFE4E8;
  }
  .cover-title-block {
    margin-top: 12px;
  }
  .cover-eyebrow {
    font-family: SFMono-Regular, Consolas, "Liberation Mono", Menlo, monospace;
    font-size: 9px;
    font-weight: 700;
    letter-spacing: 0.12em;
    text-transform: uppercase;
    color: #F48B9B;
  }
  .cover-banner h1 {
    margin: 4px 0 6px 0;
    font-family: Georgia, "Times New Roman", serif;
    font-size: 22px;
    line-height: 1.18;
    color: #FFFFFF;
    font-weight: 700;
    letter-spacing: -0.01em;
  }
  .cover-lead {
    margin: 0;
    font-size: 10.2px;
    line-height: 1.46;
    color: #CBD5E1;
    max-width: 6.9in;
  }

  /* Running Header (Pages 2 & 3) */
  .running-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    border-bottom: 2px solid #0B1D3A;
    padding-bottom: 7px;
    margin-bottom: 2px;
  }
  .running-left {
    display: flex;
    align-items: center;
    gap: 8px;
  }
  .running-bar {
    width: 4px;
    height: 18px;
    background: #C8102E;
    border-radius: 1px;
  }
  .running-title {
    font-family: Georgia, "Times New Roman", serif;
    font-size: 13.5px;
    font-weight: 700;
    color: #0B1D3A;
  }
  .running-right {
    display: flex;
    align-items: center;
    gap: 8px;
  }
  .running-tag {
    font-family: SFMono-Regular, Consolas, "Liberation Mono", Menlo, monospace;
    font-size: 8.5px;
    font-weight: 700;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    color: #C8102E;
  }
  .page-pill {
    font-family: SFMono-Regular, Consolas, "Liberation Mono", Menlo, monospace;
    font-size: 8.5px;
    font-weight: 700;
    color: #FFFFFF;
    background: #0B1D3A;
    padding: 2px 7px;
    border-radius: 3px;
  }

  /* Section Chrome */
  .section-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 6px;
  }
  .section-head-left {
    display: flex;
    align-items: center;
    gap: 7px;
  }
  .sec-num {
    font-family: SFMono-Regular, Consolas, "Liberation Mono", Menlo, monospace;
    font-size: 8.5px;
    font-weight: 700;
    color: #FFFFFF;
    background: #0B1D3A;
    padding: 2px 6px;
    border-radius: 3px;
  }
  .sec-num.crimson {
    background: #C8102E;
  }
  .sec-title {
    font-family: Georgia, "Times New Roman", serif;
    font-size: 12.5px;
    font-weight: 700;
    color: #0B1D3A;
  }
  .sec-sub {
    font-family: SFMono-Regular, Consolas, "Liberation Mono", Menlo, monospace;
    font-size: 8.3px;
    font-weight: 600;
    letter-spacing: 0.05em;
    text-transform: uppercase;
    color: #64748B;
  }

  /* Executive Principles Strip */
  .principles-strip {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 9px;
  }
  .principle-card {
    background: #F4F6FA;
    border: 1px solid #DCE3EE;
    border-top: 2.5px solid #0B1D3A;
    border-radius: 5px;
    padding: 8px 10px;
  }
  .principle-card.crimson-top {
    border-top-color: #C8102E;
  }
  .principle-kicker {
    font-family: SFMono-Regular, Consolas, "Liberation Mono", Menlo, monospace;
    font-size: 8px;
    font-weight: 700;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    color: #C8102E;
    margin-bottom: 2px;
  }
  .principle-title {
    font-size: 10.2px;
    font-weight: 700;
    color: #0B1D3A;
    margin-bottom: 3px;
  }
  .principle-body {
    font-size: 8.8px;
    line-height: 1.38;
    color: #334155;
    margin: 0;
  }

  /* Diagram Frames */
  .diagram-frame {
    border: 1px solid #DCE3EE;
    border-radius: 6px;
    background: #FFFFFF;
    padding: 8px 10px;
  }
  .diagram-frame.tinted {
    background: #F8FAFC;
  }
  .diagram-frame svg {
    display: block;
    width: 100%;
    height: auto;
  }

  /* 2-Column Split Layouts */
  .split-quadrant {
    display: grid;
    grid-template-columns: 1.06fr 0.94fr;
    gap: 10px;
    align-items: stretch;
  }
  .grid-2 {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 9px;
  }
  .grid-3 {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 9px;
  }
  .grid-4 {
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    gap: 8px;
  }

  /* Scoring Worksheet Cards */
  .worksheet-box {
    border: 1px solid #DCE3EE;
    border-radius: 6px;
    background: #FFFFFF;
    padding: 8px 10px;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
  }
  .ws-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding-bottom: 5px;
    border-bottom: 1px solid #DCE3EE;
    margin-bottom: 6px;
  }
  .ws-title {
    font-size: 10px;
    font-weight: 700;
    color: #0B1D3A;
  }
  .ws-badge {
    font-family: SFMono-Regular, Consolas, "Liberation Mono", Menlo, monospace;
    font-size: 8px;
    font-weight: 700;
    color: #0B1D3A;
    background: #F4F6FA;
    border: 1px solid #DCE3EE;
    border-radius: 3px;
    padding: 1.5px 6px;
  }
  .ws-row {
    border: 1px solid #E5EAF2;
    border-radius: 4px;
    padding: 5.5px 8px;
    background: #FAFBFD;
    margin-bottom: 5.5px;
  }
  .ws-row:last-of-type {
    margin-bottom: 0;
  }
  .ws-row-top {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 6px;
    margin-bottom: 3px;
  }
  .ws-factor {
    font-size: 9.4px;
    font-weight: 700;
    color: #0B1D3A;
  }
  .dot-scale {
    display: flex;
    align-items: center;
    gap: 3px;
    font-family: SFMono-Regular, Consolas, "Liberation Mono", Menlo, monospace;
    font-size: 7.5px;
    color: #475569;
  }
  .score-dot {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 13px;
    height: 13px;
    border-radius: 50%;
    border: 1px solid #64748B;
    background: #FFFFFF;
    font-weight: 700;
    font-size: 7px;
    color: #0B1D3A;
  }
  .ws-anchors {
    display: flex;
    justify-content: space-between;
    gap: 8px;
    font-size: 8px;
    line-height: 1.3;
    color: #475569;
  }
  .ws-anchors span strong {
    color: #0B1D3A;
  }
  .ws-tally {
    margin-top: 6px;
    background: #0B1D3A;
    color: #FFFFFF;
    border-radius: 4px;
    padding: 5.5px 9px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    font-family: SFMono-Regular, Consolas, "Liberation Mono", Menlo, monospace;
    font-size: 8px;
  }
  .ws-tally-fill {
    background: #FFFFFF;
    color: #0B1D3A;
    font-weight: 700;
    padding: 1.5px 7px;
    border-radius: 3px;
  }

  /* Worked Example Card */
  .worked-box {
    border: 1px solid #DCE3EE;
    border-left: 4px solid #C8102E;
    border-radius: 6px;
    background: #F4F6FA;
    padding: 10px 12px;
  }
  .worked-contract-bar {
    margin-top: 8px;
    background: #0B1D3A;
    color: #E2E8F0;
    border-radius: 4px;
    padding: 6px 10px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    font-family: SFMono-Regular, Consolas, "Liberation Mono", Menlo, monospace;
    font-size: 7.5px;
  }
  .worked-contract-bar strong {
    color: #F48B9B;
  }
  .anti-strip {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 9px;
  }
  .anti-pill {
    border: 1px solid #F3C4CC;
    background: #FEF7F8;
    border-radius: 5px;
    padding: 7px 9px;
  }
  .anti-pill-kicker {
    font-family: SFMono-Regular, Consolas, "Liberation Mono", Menlo, monospace;
    font-size: 7.2px;
    font-weight: 700;
    letter-spacing: 0.06em;
    text-transform: uppercase;
    color: #C8102E;
    margin-bottom: 2px;
  }
  .anti-pill-text {
    margin: 0;
    font-size: 8.3px;
    line-height: 1.35;
    color: #334155;
  }
  .telemetry-strip {
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    gap: 8px;
    margin-top: 8px;
  }
  .metric-card {
    border: 1px solid #DCE3EE;
    border-top: 2.5px solid #132D54;
    border-radius: 5px;
    padding: 7px 8px;
    background: #F8FAFC;
  }
  .metric-kicker {
    font-family: SFMono-Regular, Consolas, "Liberation Mono", Menlo, monospace;
    font-size: 7px;
    font-weight: 700;
    text-transform: uppercase;
    color: #C8102E;
    margin-bottom: 2px;
  }
  .metric-title {
    font-size: 9px;
    font-weight: 700;
    color: #0B1D3A;
    margin-bottom: 2px;
  }
  .metric-desc {
    margin: 0;
    font-size: 7.9px;
    line-height: 1.32;
    color: #475569;
  }
  .worked-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 7px;
  }
  .worked-title {
    font-size: 10.2px;
    font-weight: 700;
    color: #0B1D3A;
  }
  .worked-score {
    font-family: SFMono-Regular, Consolas, "Liberation Mono", Menlo, monospace;
    font-size: 8px;
    font-weight: 700;
    color: #C8102E;
    background: #FDF2F4;
    border: 1px solid #F3C4CC;
    padding: 2px 7px;
    border-radius: 3px;
  }
  .step-flow-3 {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 8px;
  }
  .flow-mini-card {
    background: #FFFFFF;
    border: 1px solid #DCE3EE;
    border-radius: 4px;
    padding: 6.5px 8px;
  }
  .flow-mini-tag {
    font-family: SFMono-Regular, Consolas, "Liberation Mono", Menlo, monospace;
    font-size: 7.5px;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.06em;
    color: #132D54;
    margin-bottom: 2px;
  }
  .flow-mini-tag.ai {
    color: #C8102E;
  }
  .flow-mini-card p {
    margin: 0;
    font-size: 8.5px;
    line-height: 1.36;
    color: #334155;
  }

  /* 2-Column Numbered Checklist Grid */
  .domain-panel {
    border: 1px solid #DCE3EE;
    border-radius: 6px;
    padding: 8px 10px;
    background: #FFFFFF;
  }
  .domain-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding-bottom: 5px;
    margin-bottom: 7px;
    border-bottom: 1.5px solid #0B1D3A;
  }
  .domain-title {
    font-family: Georgia, "Times New Roman", serif;
    font-size: 11px;
    font-weight: 700;
    color: #0B1D3A;
  }
  .domain-score-pill {
    font-family: SFMono-Regular, Consolas, "Liberation Mono", Menlo, monospace;
    font-size: 8px;
    font-weight: 700;
    color: #0B1D3A;
    background: #F4F6FA;
    border: 1px solid #DCE3EE;
    border-radius: 3px;
    padding: 2px 7px;
  }
  .check-grid-2 {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 6.5px;
  }
  .check-card {
    border: 1px solid #E2E8F0;
    border-radius: 4px;
    padding: 6px 8px;
    background: #FAFBFD;
    display: flex;
    align-items: flex-start;
    gap: 7px;
  }
  .check-box {
    width: 11px;
    height: 11px;
    min-width: 11px;
    border: 1.4px solid #0B1D3A;
    border-radius: 2px;
    background: #FFFFFF;
    margin-top: 2px;
  }
  .check-content {
    flex: 1;
    min-width: 0;
  }
  .check-meta {
    display: flex;
    align-items: center;
    gap: 5px;
    margin-bottom: 2px;
  }
  .check-id {
    font-family: SFMono-Regular, Consolas, "Liberation Mono", Menlo, monospace;
    font-size: 7.5px;
    font-weight: 700;
    color: #0B1D3A;
  }
  .tag-pill {
    font-family: SFMono-Regular, Consolas, "Liberation Mono", Menlo, monospace;
    font-size: 6.8px;
    font-weight: 700;
    letter-spacing: 0.05em;
    text-transform: uppercase;
    padding: 1px 5px;
    border-radius: 2px;
    background: #E8EEF7;
    color: #132D54;
  }
  .tag-pill.crimson {
    background: #FDF2F4;
    color: #C8102E;
    border: 0.5px solid #F3C4CC;
  }
  .check-text {
    font-size: 8.6px;
    line-height: 1.35;
    color: #334155;
    margin: 0;
  }
  .check-text strong {
    color: #0B1D3A;
  }
  .domain-note-card {
    border: 1px dashed #B8C4D6;
    border-radius: 4px;
    padding: 6px 8px;
    background: #F4F6FA;
    display: flex;
    flex-direction: column;
    justify-content: center;
  }
  .domain-note-label {
    font-family: SFMono-Regular, Consolas, "Liberation Mono", Menlo, monospace;
    font-size: 7.2px;
    font-weight: 700;
    letter-spacing: 0.06em;
    text-transform: uppercase;
    color: #C8102E;
    margin-bottom: 2px;
  }
  .domain-note-text {
    margin: 0;
    font-size: 8.3px;
    line-height: 1.34;
    color: #334155;
  }

  /* Ownership Reference Strip */
  .owner-card {
    border: 1px solid #DCE3EE;
    border-radius: 5px;
    padding: 7px 9px;
    background: #F8FAFC;
  }
  .owner-card-title {
    font-size: 9.2px;
    font-weight: 700;
    color: #0B1D3A;
    margin-bottom: 4px;
    padding-bottom: 3px;
    border-bottom: 1px solid #DCE3EE;
  }
  .owner-line {
    font-size: 8.2px;
    line-height: 1.32;
    color: #334155;
    margin-bottom: 3px;
  }
  .owner-line:last-child {
    margin-bottom: 0;
  }
  .badge-code {
    font-family: SFMono-Regular, Consolas, "Liberation Mono", Menlo, monospace;
    font-size: 7px;
    font-weight: 700;
    color: #FFFFFF;
    background: #0B1D3A;
    padding: 1px 4px;
    border-radius: 2px;
    margin-right: 4px;
  }
  .badge-ai {
    font-family: SFMono-Regular, Consolas, "Liberation Mono", Menlo, monospace;
    font-size: 7px;
    font-weight: 700;
    color: #C8102E;
    background: #FDF2F4;
    border: 0.5px solid #F3C4CC;
    padding: 0.5px 4px;
    border-radius: 2px;
    margin-right: 4px;
  }

  /* Risk / Failure Mode Cards */
  .risk-card {
    border: 1px solid #DCE3EE;
    border-top: 3px solid #C8102E;
    border-radius: 5px;
    padding: 8px 9px;
    background: #FFFFFF;
  }
  .risk-kicker {
    font-family: SFMono-Regular, Consolas, "Liberation Mono", Menlo, monospace;
    font-size: 7.5px;
    font-weight: 700;
    letter-spacing: 0.06em;
    text-transform: uppercase;
    color: #C8102E;
    margin-bottom: 2px;
  }
  .risk-title {
    font-size: 9.8px;
    font-weight: 700;
    color: #0B1D3A;
    margin-bottom: 3px;
  }
  .risk-body {
    font-size: 8.4px;
    line-height: 1.36;
    color: #475569;
    margin: 0 0 4px 0;
  }
  .risk-fix {
    font-size: 8.3px;
    line-height: 1.35;
    color: #0B1D3A;
    background: #F4F6FA;
    border-radius: 3px;
    padding: 4px 6px;
    margin: 0;
  }

  /* Tally Bar */
  .tally-bar {
    background: #F4F6FA;
    border: 1px solid #0B1D3A;
    border-radius: 5px;
    padding: 7px 11px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
  }
  .tally-label {
    font-size: 9.2px;
    font-weight: 700;
    color: #0B1D3A;
  }
  .tally-sub {
    font-size: 8px;
    color: #475569;
    margin-top: 1px;
  }
  .tally-slots {
    display: flex;
    align-items: center;
    gap: 6px;
    font-family: SFMono-Regular, Consolas, "Liberation Mono", Menlo, monospace;
    font-size: 8.2px;
    font-weight: 700;
    color: #0B1D3A;
  }
  .tally-box {
    background: #FFFFFF;
    border: 1px solid #94A3B8;
    border-radius: 3px;
    padding: 3px 7px;
  }
  .tally-box.total {
    background: #0B1D3A;
    border-color: #0B1D3A;
    color: #FFFFFF;
  }

  /* Score Band & Triage Cards */
  .band-card {
    border: 1px solid #DCE3EE;
    border-top: 3.5px solid #0B1D3A;
    border-radius: 5px;
    padding: 8px 10px;
    background: #FAFBFD;
  }
  .band-card.crimson {
    border-top-color: #C8102E;
    background: #FDF2F4;
  }
  .band-card.mid {
    border-top-color: #334155;
  }
  .band-range {
    font-family: SFMono-Regular, Consolas, "Liberation Mono", Menlo, monospace;
    font-size: 8.5px;
    font-weight: 700;
    color: #C8102E;
    margin-bottom: 2px;
  }
  .band-card:not(.crimson) .band-range {
    color: #132D54;
  }
  .band-title {
    font-size: 10.2px;
    font-weight: 700;
    color: #0B1D3A;
    margin-bottom: 3px;
  }
  .band-body {
    margin: 0;
    font-size: 8.5px;
    line-height: 1.38;
    color: #334155;
  }

  .triage-row {
    display: grid;
    grid-template-columns: 96px 1fr 1.15fr;
    gap: 9px;
    align-items: center;
    border: 1px solid #DCE3EE;
    border-radius: 5px;
    padding: 7px 10px;
    background: #FFFFFF;
  }
  .triage-badge {
    font-family: SFMono-Regular, Consolas, "Liberation Mono", Menlo, monospace;
    font-size: 8.2px;
    font-weight: 700;
    text-align: center;
    padding: 5px 6px;
    border-radius: 4px;
    color: #FFFFFF;
    background: #0B1D3A;
  }
  .triage-badge.p0 {
    background: #C8102E;
  }
  .triage-badge.p1 {
    background: #132D54;
  }
  .triage-badge.p2 {
    background: #475569;
  }
  .triage-col-title {
    font-family: SFMono-Regular, Consolas, "Liberation Mono", Menlo, monospace;
    font-size: 7px;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.06em;
    color: #64748B;
    margin-bottom: 2px;
  }
  .triage-col-text {
    font-size: 8.6px;
    line-height: 1.35;
    color: #1E293B;
  }

  /* Scope & Ownership Cards */
  .scope-card {
    border: 1px solid #DCE3EE;
    border-radius: 6px;
    padding: 9px 11px;
    background: #F4F6FA;
  }
  .scope-card h4 {
    margin: 0 0 6px 0;
    font-family: Georgia, "Times New Roman", serif;
    font-size: 10.6px;
    font-weight: 700;
    color: #0B1D3A;
    padding-bottom: 4px;
    border-bottom: 1px solid #DCE3EE;
  }
  .scope-list {
    list-style: none;
    margin: 0;
    padding: 0;
    display: flex;
    flex-direction: column;
    gap: 4.5px;
  }
  .scope-list li {
    display: flex;
    align-items: flex-start;
    gap: 6px;
    font-size: 8.6px;
    line-height: 1.36;
    color: #334155;
  }
  .day-tag {
    font-family: SFMono-Regular, Consolas, "Liberation Mono", Menlo, monospace;
    font-size: 7.2px;
    font-weight: 700;
    color: #FFFFFF;
    background: #132D54;
    padding: 1.5px 6px;
    border-radius: 2px;
    min-width: 56px;
    white-space: nowrap;
    flex-shrink: 0;
    text-align: center;
    margin-top: 1px;
  }
  .day-tag.crimson {
    background: #C8102E;
  }

  /* Release Gates / Fit Cards */
  .gate-card {
    border: 1px solid #DCE3EE;
    border-left: 3px solid #0B1D3A;
    border-radius: 4px;
    padding: 6.5px 8px;
    background: #FFFFFF;
  }
  .gate-card-title {
    font-size: 8.8px;
    font-weight: 700;
    color: #0B1D3A;
    margin-bottom: 2px;
  }
  .gate-card-body {
    margin: 0;
    font-size: 8px;
    line-height: 1.32;
    color: #475569;
  }

  /* Closing Executive Navy CTA Band */
  .cta-band {
    background: #0B1D3A;
    color: #FFFFFF;
    border-left: 4px solid #C8102E;
    border-radius: 6px;
    padding: 11px 14px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 14px;
  }
  .cta-band-title {
    font-family: Georgia, "Times New Roman", serif;
    font-size: 11.5px;
    font-weight: 700;
    color: #FFFFFF;
    margin: 0 0 3px 0;
  }
  .cta-band-body {
    margin: 0;
    font-size: 8.8px;
    line-height: 1.4;
    color: #CBD5E1;
  }
  .cta-actions {
    display: flex;
    flex-direction: column;
    gap: 4px;
    min-width: 195px;
    text-align: right;
  }
  .cta-pill {
    font-family: SFMono-Regular, Consolas, "Liberation Mono", Menlo, monospace;
    font-size: 8.2px;
    font-weight: 700;
    color: #FFFFFF;
    background: #C8102E;
    padding: 4px 9px;
    border-radius: 3px;
    text-align: center;
  }
  .cta-pill.secondary {
    background: rgba(255, 255, 255, 0.1);
    border: 1px solid rgba(255, 255, 255, 0.22);
    color: #E2E8F0;
    font-weight: 600;
  }

  /* Page Footer */
  .page-footer {
    border-top: 1px solid #DCE3EE;
    padding-top: 6px;
    margin-top: 6px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    font-family: SFMono-Regular, Consolas, "Liberation Mono", Menlo, monospace;
    font-size: 8px;
    color: #64748B;
  }
  .page-footer strong {
    color: #0B1D3A;
  }
`;

function renderCoverBanner(logoUri, serviceName, rightPills, eyebrow, title, lead) {
  return `
    <header class="cover-banner">
      <svg class="cover-grid-bg" viewBox="0 0 850 180" preserveAspectRatio="none" aria-hidden="true">
        <defs>
          <pattern id="bpGrid" width="24" height="24" patternUnits="userSpaceOnUse">
            <path d="M 24 0 L 0 0 0 24" fill="none" stroke="#FFFFFF" stroke-width="0.6" stroke-opacity="0.06" />
          </pattern>
        </defs>
        <rect width="850" height="180" fill="url(#bpGrid)" />
        <circle cx="790" cy="35" r="90" fill="#132D54" fill-opacity="0.45" />
        <line x1="650" y1="0" x2="850" y2="180" stroke="#C8102E" stroke-width="1" stroke-opacity="0.28" />
      </svg>
      <div class="cover-content">
        <div class="cover-top">
          <div class="cover-brand">
            <img src="${logoUri}" alt="Adroit Consulting" />
            <div>
              <div class="brand-name">Adroit Consulting</div>
              <div class="brand-sub">${escapeHtml(serviceName)}</div>
            </div>
          </div>
          <div class="pill-row">
            ${rightPills
              .map(
                (pill, idx) =>
                  `<span class="meta-pill ${idx === 0 ? "accent" : ""}">${escapeHtml(pill)}</span>`,
              )
              .join("")}
          </div>
        </div>
        <div class="cover-title-block">
          <div class="cover-eyebrow">${escapeHtml(eyebrow)}</div>
          <h1>${escapeHtml(title)}</h1>
          <p class="cover-lead">${escapeHtml(lead)}</p>
        </div>
      </div>
    </header>
  `;
}

function renderRunningHeader(title, rightTag, pageNum, totalPages) {
  return `
    <div class="running-header">
      <div class="running-left">
        <span class="running-bar"></span>
        <div class="running-title">${escapeHtml(title)}</div>
      </div>
      <div class="running-right">
        <span class="running-tag">${escapeHtml(rightTag)}</span>
        <span class="page-pill">0${pageNum} / 0${totalPages}</span>
      </div>
    </div>
  `;
}

function renderSectionHead(num, title, sub, crimson = false) {
  return `
    <div class="section-head">
      <div class="section-head-left">
        <span class="sec-num ${crimson ? "crimson" : ""}">${escapeHtml(num)}</span>
        <div class="sec-title">${escapeHtml(title)}</div>
      </div>
      <div class="sec-sub">${escapeHtml(sub)}</div>
    </div>
  `;
}

function renderFooter(docTitle, pageNum, totalPages) {
  return `
    <footer class="page-footer">
      <span><strong>ADROIT CONSULTING</strong> &middot; adroit.io &middot; contact@adroit.io &middot; ${escapeHtml(docTitle)}</span>
      <span>PAGE ${pageNum} OF ${totalPages}</span>
    </footer>
  `;
}

function renderPrinciplesStrip(items) {
  return `
    <div class="principles-strip">
      ${items
        .map(
          (item, i) => `
        <div class="principle-card ${i === 1 ? "crimson-top" : ""}">
          <div class="principle-kicker">${escapeHtml(item.kicker)}</div>
          <div class="principle-title">${escapeHtml(item.title)}</div>
          <p class="principle-body">${escapeHtml(item.body)}</p>
        </div>`,
        )
        .join("")}
    </div>
  `;
}

function renderCheckGridDomain(title, scoreLabel, items, noteCard = null) {
  return `
    <div class="domain-panel">
      <div class="domain-head">
        <div class="domain-title">${escapeHtml(title)}</div>
        <div class="domain-score-pill">${escapeHtml(scoreLabel)}</div>
      </div>
      <div class="check-grid-2">
        ${items
          .map(
            (item) => `
          <div class="check-card">
            <span class="check-box"></span>
            <div class="check-content">
              <div class="check-meta">
                <span class="check-id">${escapeHtml(item.id)}</span>
                <span class="tag-pill ${item.crimson ? "crimson" : ""}">${escapeHtml(item.tag)}</span>
              </div>
              <p class="check-text"><strong>${escapeHtml(item.lead)}:</strong> ${escapeHtml(item.detail)}</p>
            </div>
          </div>`,
          )
          .join("")}
        ${
          noteCard
            ? `
          <div class="domain-note-card">
            <div class="domain-note-label">${escapeHtml(noteCard.label)}</div>
            <p class="domain-note-text">${escapeHtml(noteCard.text)}</p>
          </div>`
            : ""
        }
      </div>
    </div>
  `;
}

function renderCtaBand(title, body, urlPill) {
  return `
    <div class="cta-band">
      <div>
        <div class="cta-band-title">${escapeHtml(title)}</div>
        <p class="cta-band-body">${escapeHtml(body)}</p>
      </div>
      <div class="cta-actions">
        <div class="cta-pill">${escapeHtml(urlPill)}</div>
        <div class="cta-pill secondary">contact@adroit.io</div>
      </div>
    </div>
  `;
}

function wrapHtml(title, bodyHtml) {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(title)}</title>
  <style>${SHARED_CSS}</style>
</head>
<body>${bodyHtml}</body>
</html>`;
}

/* ============================================================================
 * BLUEPRINT 1: WORKFLOW AUTOMATION & AI GUARDRAIL BLUEPRINT
 * ============================================================================ */

function renderQuadrantSvg() {
  return `
    <svg viewBox="0 0 365 256" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="2 by 2 Automation Priority Quadrant">
      <!-- Plot Frame Background -->
      <rect x="44" y="18" width="150" height="102" fill="#FEF7F8" stroke="#E2E8F0" stroke-width="1" />
      <rect x="194" y="18" width="156" height="102" fill="#EEF3FA" stroke="#0B1D3A" stroke-width="1.2" />
      <rect x="44" y="120" width="150" height="102" fill="#F8FAFC" stroke="#E2E8F0" stroke-width="1" />
      <rect x="194" y="120" width="156" height="102" fill="#F4F6FA" stroke="#DCE3EE" stroke-width="1" />

      <!-- Quadrant Headers -->
      <text x="52" y="33" font-family="SFMono-Regular,Consolas,monospace" font-size="7.5" font-weight="700" fill="#C8102E">CLEAN DATA FIRST</text>
      <text x="52" y="43" font-family="Arial,sans-serif" font-size="7.2" fill="#64748B">High pain, missing keys/IDs</text>

      <rect x="202" y="23" width="84" height="13" rx="2" fill="#0B1D3A" />
      <text x="207" y="32" font-family="SFMono-Regular,Consolas,monospace" font-size="7.2" font-weight="700" fill="#FFFFFF">AUTOMATE FIRST</text>
      <text x="202" y="46" font-family="Arial,sans-serif" font-size="7.2" fill="#132D54" font-weight="600">Bounded AI + Deterministic Commit</text>

      <text x="52" y="135" font-family="SFMono-Regular,Consolas,monospace" font-size="7.5" font-weight="700" fill="#64748B">DEFER / KEEP MANUAL</text>
      <text x="52" y="145" font-family="Arial,sans-serif" font-size="7.2" fill="#64748B">Rare exceptions, high judgment</text>

      <text x="202" y="135" font-family="SFMono-Regular,Consolas,monospace" font-size="7.5" font-weight="700" fill="#132D54">CODE / FLOW SCRIPT</text>
      <text x="202" y="145" font-family="Arial,sans-serif" font-size="7.2" fill="#475569">Pure rules, no LLM needed</text>

      <!-- Mid-Axis Crosshair -->
      <line x1="194" y1="18" x2="194" y2="222" stroke="#0B1D3A" stroke-width="1.2" stroke-dasharray="3,3" />
      <line x1="44" y1="120" x2="350" y2="120" stroke="#0B1D3A" stroke-width="1.2" stroke-dasharray="3,3" />

      <!-- Outer Axes -->
      <line x1="44" y1="222" x2="354" y2="222" stroke="#0B1D3A" stroke-width="1.5" />
      <polygon points="354,222 348,218.5 348,225.5" fill="#0B1D3A" />
      <line x1="44" y1="222" x2="44" y2="14" stroke="#0B1D3A" stroke-width="1.5" />
      <polygon points="44,14 40.5,20 47.5,20" fill="#0B1D3A" />

      <!-- Axis Labels -->
      <text x="197" y="242" text-anchor="middle" font-family="SFMono-Regular,Consolas,monospace" font-size="7.8" font-weight="700" fill="#0B1D3A">DATA, KEYS &amp; INTEGRATION READINESS &#8594;</text>
      <text x="15" y="120" text-anchor="middle" transform="rotate(-90 15 120)" font-family="SFMono-Regular,Consolas,monospace" font-size="7.8" font-weight="700" fill="#0B1D3A">WEEKLY REWORK &amp; VOLUME &#8594;</text>

      <!-- Plotted Example Workflows -->
      <!-- Automate First -->
      <circle cx="292" cy="60" r="5" fill="#C8102E" />
      <text x="292" y="75" text-anchor="middle" font-family="Arial,sans-serif" font-size="7.6" font-weight="700" fill="#0B1D3A">Case / Order Triage</text>

      <circle cx="242" cy="88" r="4.5" fill="#0B1D3A" />
      <text x="242" y="102" text-anchor="middle" font-family="Arial,sans-serif" font-size="7.4" font-weight="700" fill="#0B1D3A">Invoice Exception Sync</text>

      <!-- Clean Data First -->
      <circle cx="116" cy="70" r="4.5" fill="#C8102E" fill-opacity="0.75" />
      <text x="116" y="84" text-anchor="middle" font-family="Arial,sans-serif" font-size="7.4" font-weight="600" fill="#334155">Multi-ERP Recon</text>

      <circle cx="144" cy="96" r="4" fill="#64748B" />
      <text x="144" y="109" text-anchor="middle" font-family="Arial,sans-serif" font-size="7.2" fill="#475569">Contract Renewals</text>

      <!-- Script -->
      <circle cx="288" cy="172" r="4.5" fill="#132D54" />
      <text x="288" y="186" text-anchor="middle" font-family="Arial,sans-serif" font-size="7.4" font-weight="600" fill="#132D54">Nightly Billing Batch</text>

      <circle cx="235" cy="196" r="4" fill="#132D54" />
      <text x="235" y="210" text-anchor="middle" font-family="Arial,sans-serif" font-size="7.2" fill="#475569">SLA Breach Alerts</text>

      <!-- Defer -->
      <circle cx="106" cy="178" r="4" fill="#94A3B8" />
      <text x="106" y="192" text-anchor="middle" font-family="Arial,sans-serif" font-size="7.2" fill="#64748B">Bespoke Exec Deals</text>
    </svg>
  `;
}

function renderBoundaryLaneSvg() {
  return `
    <svg viewBox="0 0 720 186" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Split-Lane Deterministic vs Bounded AI Architecture">
      <defs>
        <marker id="arrowNavy" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto">
          <path d="M 0 1 L 8 5 L 0 9 z" fill="#0B1D3A" />
        </marker>
        <marker id="arrowCrimson" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto">
          <path d="M 0 1 L 8 5 L 0 9 z" fill="#C8102E" />
        </marker>
      </defs>

      <!-- Left Lane: Bounded AI (Probabilistic) -->
      <rect x="6" y="6" width="244" height="174" rx="6" fill="#FEF7F8" stroke="#C8102E" stroke-width="1.3" stroke-dasharray="4,3" />
      <text x="16" y="22" font-family="SFMono-Regular,Consolas,monospace" font-size="8" font-weight="700" fill="#C8102E">BOUNDED AI LANE (PROBABILISTIC)</text>

      <rect x="18" y="34" width="220" height="32" rx="4" fill="#FFFFFF" stroke="#E2B4BD" stroke-width="1" />
      <text x="26" y="47" font-family="Arial,sans-serif" font-size="8.5" font-weight="700" fill="#0B1D3A">1. Unstructured Signal + PII Scrubber</text>
      <text x="26" y="59" font-family="Arial,sans-serif" font-size="7.5" fill="#475569">Strip tokens, secrets &amp; unrelated customer fields</text>

      <line x1="128" y1="66" x2="128" y2="80" stroke="#C8102E" stroke-width="1.4" marker-end="url(#arrowCrimson)" />

      <rect x="18" y="83" width="220" height="40" rx="4" fill="#FFFFFF" stroke="#C8102E" stroke-width="1.1" />
      <text x="26" y="97" font-family="Arial,sans-serif" font-size="8.5" font-weight="700" fill="#0B1D3A">2. LLM Classify, Extract &amp; Summarize</text>
      <text x="26" y="109" font-family="Arial,sans-serif" font-size="7.5" fill="#475569">Emits typed JSON draft + confidence score</text>
      <text x="26" y="118" font-family="SFMono-Regular,Consolas,monospace" font-size="7" font-weight="700" fill="#C8102E">ZERO DIRECT WRITE PRIVILEGES</text>

      <rect x="18" y="136" width="220" height="34" rx="4" fill="#FDF2F4" stroke="#F3C4CC" stroke-width="1" />
      <text x="26" y="150" font-family="SFMono-Regular,Consolas,monospace" font-size="7.3" font-weight="700" fill="#C8102E">FORBIDDEN IN PROMPTS</text>
      <text x="26" y="162" font-family="Arial,sans-serif" font-size="7.5" fill="#334155">Pricing math, discounts, OWD permissions, billing state</text>

      <!-- Center Gate: Schema & Confidence Gate -->
      <line x1="238" y1="103" x2="275" y2="103" stroke="#0B1D3A" stroke-width="1.5" marker-end="url(#arrowNavy)" />

      <rect x="278" y="52" width="126" height="68" rx="6" fill="#0B1D3A" />
      <rect x="284" y="57" width="114" height="14" rx="2" fill="#C8102E" />
      <text x="341" y="67" text-anchor="middle" font-family="SFMono-Regular,Consolas,monospace" font-size="7.4" font-weight="700" fill="#FFFFFF">VALIDATION GATE</text>
      <text x="341" y="84" text-anchor="middle" font-family="Arial,sans-serif" font-size="8" font-weight="700" fill="#FFFFFF">Schema + Enum Check</text>
      <text x="341" y="97" text-anchor="middle" font-family="Arial,sans-serif" font-size="7.6" fill="#CBD5E1">Confidence &ge; Threshold</text>
      <text x="341" y="109" text-anchor="middle" font-family="SFMono-Regular,Consolas,monospace" font-size="7" fill="#9FB3CC">FAIL-CLOSED ROUTER</text>

      <!-- Escalation Branch Down -->
      <line x1="341" y1="120" x2="341" y2="138" stroke="#C8102E" stroke-width="1.5" marker-end="url(#arrowCrimson)" />
      <text x="348" y="132" font-family="SFMono-Regular,Consolas,monospace" font-size="7" font-weight="700" fill="#C8102E">FAIL / LOW CONF</text>

      <rect x="266" y="141" width="150" height="39" rx="4" fill="#FFFFFF" stroke="#C8102E" stroke-width="1.3" />
      <text x="341" y="156" text-anchor="middle" font-family="Arial,sans-serif" font-size="8.4" font-weight="700" fill="#C8102E">Human Review Queue</text>
      <text x="341" y="169" text-anchor="middle" font-family="Arial,sans-serif" font-size="7.3" fill="#334155">Source payload + trace ID attached</text>

      <!-- Pass Arrow Right -->
      <line x1="404" y1="86" x2="438" y2="86" stroke="#0B1D3A" stroke-width="1.6" marker-end="url(#arrowNavy)" />
      <text x="421" y="79" text-anchor="middle" font-family="SFMono-Regular,Consolas,monospace" font-size="7" font-weight="700" fill="#0B1D3A">PASS</text>

      <!-- Right Lane: Deterministic System of Truth -->
      <rect x="441" y="6" width="273" height="174" rx="6" fill="#F4F6FA" stroke="#0B1D3A" stroke-width="1.4" />
      <text x="453" y="22" font-family="SFMono-Regular,Consolas,monospace" font-size="8" font-weight="700" fill="#0B1D3A">DETERMINISTIC LANE (SYSTEM OF TRUTH)</text>

      <rect x="453" y="34" width="249" height="38" rx="4" fill="#FFFFFF" stroke="#0B1D3A" stroke-width="1" />
      <text x="462" y="48" font-family="Arial,sans-serif" font-size="8.5" font-weight="700" fill="#0B1D3A">3. Rule Engine / Apex / Flow Verification</text>
      <text x="462" y="60" font-family="Arial,sans-serif" font-size="7.5" fill="#475569">Recompute totals, verify permissions &amp; policy caps</text>

      <line x1="577" y1="72" x2="577" y2="85" stroke="#0B1D3A" stroke-width="1.4" marker-end="url(#arrowNavy)" />

      <rect x="453" y="88" width="249" height="38" rx="4" fill="#FFFFFF" stroke="#0B1D3A" stroke-width="1" />
      <text x="462" y="102" font-family="Arial,sans-serif" font-size="8.5" font-weight="700" fill="#0B1D3A">4. Idempotent State Commit + Outbox</text>
      <text x="462" y="114" font-family="Arial,sans-serif" font-size="7.5" fill="#475569">Upsert on external ID; emit events strictly post-commit</text>

      <line x1="577" y1="126" x2="577" y2="139" stroke="#0B1D3A" stroke-width="1.4" marker-end="url(#arrowNavy)" />

      <rect x="453" y="142" width="249" height="30" rx="4" fill="#0B1D3A" />
      <text x="462" y="156" font-family="SFMono-Regular,Consolas,monospace" font-size="7.6" font-weight="700" fill="#FFFFFF">5. IMMUTABLE AUDIT TRACE + REGRESSION SET</text>
      <text x="462" y="166" font-family="Arial,sans-serif" font-size="7.2" fill="#CBD5E1">Record input IDs, rule/prompt version &amp; outcome</text>
    </svg>
  `;
}

function renderTargetPipelineSvg() {
  return `
    <svg viewBox="0 0 720 206" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Coordinated Exception-Driven Pipeline Schematic">
      <defs>
        <marker id="pipeNavy" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto">
          <path d="M 0 1 L 8 5 L 0 9 z" fill="#0B1D3A" />
        </marker>
        <marker id="pipeRed" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto">
          <path d="M 0 1 L 8 5 L 0 9 z" fill="#C8102E" />
        </marker>
      </defs>

      <!-- Track Labels -->
      <rect x="6" y="8" width="708" height="104" rx="6" fill="#F4F6FA" stroke="#DCE3EE" stroke-width="1" />
      <text x="16" y="22" font-family="SFMono-Regular,Consolas,monospace" font-size="7.6" font-weight="700" fill="#0B1D3A">PRIMARY COORDINATED EXECUTION TRACK</text>

      <rect x="6" y="122" width="708" height="78" rx="6" fill="#FEF7F8" stroke="#F3C4CC" stroke-width="1" />
      <text x="16" y="136" font-family="SFMono-Regular,Consolas,monospace" font-size="7.6" font-weight="700" fill="#C8102E">FAIL-CLOSED RECOVERY &amp; ESCALATION TRACK (NO SILENT DROPS)</text>

      <!-- Stage 1 -->
      <rect x="16" y="30" width="154" height="72" rx="5" fill="#0B1D3A" />
      <text x="25" y="45" font-family="SFMono-Regular,Consolas,monospace" font-size="7.5" font-weight="700" fill="#F48B9B">STAGE 01</text>
      <text x="25" y="59" font-family="Arial,sans-serif" font-size="9.2" font-weight="700" fill="#FFFFFF">Intake + Key Lock</text>
      <text x="25" y="73" font-family="Arial,sans-serif" font-size="7.6" fill="#CBD5E1">Webhook, form or case</text>
      <text x="25" y="84" font-family="Arial,sans-serif" font-size="7.6" fill="#CBD5E1">with external idempotency</text>
      <text x="25" y="95" font-family="Arial,sans-serif" font-size="7.6" fill="#CBD5E1">key &amp; trace ID</text>

      <line x1="170" y1="66" x2="192" y2="66" stroke="#0B1D3A" stroke-width="1.6" marker-end="url(#pipeNavy)" />

      <!-- Stage 2 -->
      <rect x="195" y="30" width="154" height="72" rx="5" fill="#FFFFFF" stroke="#0B1D3A" stroke-width="1.4" />
      <text x="204" y="45" font-family="SFMono-Regular,Consolas,monospace" font-size="7.5" font-weight="700" fill="#C8102E">STAGE 02</text>
      <text x="204" y="59" font-family="Arial,sans-serif" font-size="9.2" font-weight="700" fill="#0B1D3A">Bounded AI Assist</text>
      <text x="204" y="73" font-family="Arial,sans-serif" font-size="7.6" fill="#334155">Strip PII, classify intent,</text>
      <text x="204" y="84" font-family="Arial,sans-serif" font-size="7.6" fill="#334155">extract typed JSON &amp;</text>
      <text x="204" y="95" font-family="Arial,sans-serif" font-size="7.6" fill="#334155">validate strict schema</text>

      <line x1="349" y1="66" x2="371" y2="66" stroke="#0B1D3A" stroke-width="1.6" marker-end="url(#pipeNavy)" />

      <!-- Stage 3 -->
      <rect x="374" y="30" width="154" height="72" rx="5" fill="#FFFFFF" stroke="#0B1D3A" stroke-width="1.4" />
      <text x="383" y="45" font-family="SFMono-Regular,Consolas,monospace" font-size="7.5" font-weight="700" fill="#132D54">STAGE 03</text>
      <text x="383" y="59" font-family="Arial,sans-serif" font-size="9.2" font-weight="700" fill="#0B1D3A">Rule Commit + Sync</text>
      <text x="383" y="73" font-family="Arial,sans-serif" font-size="7.6" fill="#334155">Flow/Apex applies rules,</text>
      <text x="383" y="84" font-family="Arial,sans-serif" font-size="7.6" fill="#334155">commits CRM/ERP truth,</text>
      <text x="383" y="95" font-family="Arial,sans-serif" font-size="7.6" fill="#334155">publishes via outbox</text>

      <line x1="528" y1="66" x2="550" y2="66" stroke="#0B1D3A" stroke-width="1.6" marker-end="url(#pipeNavy)" />

      <!-- Stage 4 -->
      <rect x="553" y="30" width="151" height="72" rx="5" fill="#132D54" />
      <text x="562" y="45" font-family="SFMono-Regular,Consolas,monospace" font-size="7.5" font-weight="700" fill="#9FB3CC">STAGE 04</text>
      <text x="562" y="59" font-family="Arial,sans-serif" font-size="9.2" font-weight="700" fill="#FFFFFF">Observe &amp; Audit</text>
      <text x="562" y="73" font-family="Arial,sans-serif" font-size="7.6" fill="#CBD5E1">Log cycle time, cost,</text>
      <text x="562" y="84" font-family="Arial,sans-serif" font-size="7.6" fill="#CBD5E1">exception rate &amp; live</text>
      <text x="562" y="95" font-family="Arial,sans-serif" font-size="7.6" fill="#CBD5E1">SLA countdown timers</text>

      <!-- Downward Crimson Guardrail Connectors -->
      <line x1="93" y1="102" x2="93" y2="142" stroke="#C8102E" stroke-width="1.3" stroke-dasharray="3,2" marker-end="url(#pipeRed)" />
      <line x1="272" y1="102" x2="272" y2="142" stroke="#C8102E" stroke-width="1.3" stroke-dasharray="3,2" marker-end="url(#pipeRed)" />
      <line x1="451" y1="102" x2="451" y2="142" stroke="#C8102E" stroke-width="1.3" stroke-dasharray="3,2" marker-end="url(#pipeRed)" />
      <line x1="628" y1="102" x2="628" y2="142" stroke="#C8102E" stroke-width="1.3" stroke-dasharray="3,2" marker-end="url(#pipeRed)" />

      <!-- Recovery Nodes -->
      <rect x="16" y="145" width="154" height="46" rx="4" fill="#FFFFFF" stroke="#C8102E" stroke-width="1.1" />
      <text x="24" y="159" font-family="SFMono-Regular,Consolas,monospace" font-size="7.2" font-weight="700" fill="#C8102E">MALFORMED / REPLAY</text>
      <text x="24" y="172" font-family="Arial,sans-serif" font-size="7.8" fill="#1E293B">4xx reject early; duplicate</text>
      <text x="24" y="183" font-family="Arial,sans-serif" font-size="7.8" fill="#1E293B">returns prior safe ack</text>

      <rect x="195" y="145" width="154" height="46" rx="4" fill="#FFFFFF" stroke="#C8102E" stroke-width="1.1" />
      <text x="203" y="159" font-family="SFMono-Regular,Consolas,monospace" font-size="7.2" font-weight="700" fill="#C8102E">SCHEMA / LOW CONF</text>
      <text x="203" y="172" font-family="Arial,sans-serif" font-size="7.8" fill="#1E293B">Bypass commit; route to</text>
      <text x="203" y="183" font-family="Arial,sans-serif" font-size="7.8" fill="#1E293B">Human Review Queue</text>

      <rect x="374" y="145" width="154" height="46" rx="4" fill="#FFFFFF" stroke="#C8102E" stroke-width="1.1" />
      <text x="382" y="159" font-family="SFMono-Regular,Consolas,monospace" font-size="7.2" font-weight="700" fill="#C8102E">429 / TIMEOUT / CONFLICT</text>
      <text x="382" y="172" font-family="Arial,sans-serif" font-size="7.8" fill="#1E293B">Dead-letter queue with</text>
      <text x="382" y="183" font-family="Arial,sans-serif" font-size="7.8" fill="#1E293B">bounded backoff retry</text>

      <rect x="553" y="145" width="151" height="46" rx="4" fill="#FFFFFF" stroke="#C8102E" stroke-width="1.1" />
      <text x="561" y="159" font-family="SFMono-Regular,Consolas,monospace" font-size="7.2" font-weight="700" fill="#C8102E">SLA BREACH / DRIFT</text>
      <text x="561" y="172" font-family="Arial,sans-serif" font-size="7.8" fill="#1E293B">Page queue owner; log</text>
      <text x="561" y="183" font-family="Arial,sans-serif" font-size="7.8" fill="#1E293B">case to golden eval suite</text>
    </svg>
  `;
}

function buildOperationalPdfHtml(logoUri) {
  const title = "Workflow Automation & AI Guardrail Blueprint";

  const wsFactors = [
    {
      name: "Weekly Volume",
      low: "Rare edge exceptions",
      high: "Daily/hourly triage or syncs",
    },
    {
      name: "Manual Rework Cost",
      low: "Single-click review",
      high: "Swivel-chair CRM/ERP copy",
    },
    {
      name: "Blast Radius Safety",
      low: "Irreversible financial risk",
      high: "Reversible, deterministic rules",
    },
    {
      name: "Data & Key Readiness",
      low: "Missing IDs, free text",
      high: "Clean external keys & SLAs",
    },
  ];

  const page1 = `
    <section class="page">
      <div>
        ${renderCoverBanner(
          logoUri,
          "Operational Intelligence",
          ["Architecture & Guardrail Brief", "3-Page Field Spec", "Adroit Consulting"],
          "Prioritization & Production Reliability Framework",
          title,
          "Decide which operational workflows deserve automation first, keep deterministic rules strictly in charge of state and money, and enforce fail-closed guardrails around every AI step.",
        )}
      </div>

      <div class="page-body">
        <div class="stack">
          ${renderPrinciplesStrip([
            {
              kicker: "Principle 01",
              title: "Deterministic Truth",
              body: "Code, formulas, and Flows compute prices, dates, permissions, and database commits. Prompts never own business math.",
            },
            {
              kicker: "Principle 02",
              title: "Bounded AI Scope",
              body: "Use models only for unstructured reading, classification, extraction, and drafting—always gated by strict typed schemas.",
            },
            {
              kicker: "Principle 03",
              title: "Fail-Closed Recovery",
              body: "Ambiguity or API errors pause writes and route safely to human or dead-letter queues with full payload trace context.",
            },
          ])}

          <div>
            ${renderSectionHead("01", "Automation Candidate Selection & Scoring Worksheet", "Plot candidates & tally / 20")}
            <div class="split-quadrant">
              <div class="diagram-frame">
                ${renderQuadrantSvg()}
              </div>
              <div class="worksheet-box">
                <div>
                  <div class="ws-header">
                    <div class="ws-title">Candidate Scoring Worksheet</div>
                    <div class="ws-badge">RATE 1 – 5 EACH</div>
                  </div>
                  ${wsFactors
                    .map(
                      (f) => `
                    <div class="ws-row">
                      <div class="ws-row-top">
                        <span class="ws-factor">${escapeHtml(f.name)}</span>
                        <span class="dot-scale">
                          <span class="score-dot">1</span>
                          <span class="score-dot">2</span>
                          <span class="score-dot">3</span>
                          <span class="score-dot">4</span>
                          <span class="score-dot">5</span>
                          <span>= ___</span>
                        </span>
                      </div>
                      <div class="ws-anchors">
                        <span><strong>1:</strong> ${escapeHtml(f.low)}</span>
                        <span><strong>5:</strong> ${escapeHtml(f.high)}</span>
                      </div>
                    </div>`,
                    )
                    .join("")}
                </div>
                <div class="ws-tally">
                  <span>16–20 Build &middot; 11–15 Clean Data &middot; &le;10 Defer</span>
                  <span class="tally-box total" style="border:1px solid rgba(255,255,255,0.35);">TOTAL: ___ / 20</span>
                </div>
              </div>
            </div>
          </div>

          <div class="worked-box">
            <div class="worked-head">
              <div class="worked-title">Worked Pattern: Inbound Order &amp; Support Exception Triage</div>
              <div class="worked-score">CANDIDATE SCORE: 18 / 20 &middot; AUTOMATE FIRST</div>
            </div>
            <div class="step-flow-3">
              <div class="flow-mini-card">
                <div class="flow-mini-tag">1. Unstructured Signal</div>
                <p>Customer replies to invoice email with damaged-item photo, PO reference, and mixed free-text SKU quantities.</p>
              </div>
              <div class="flow-mini-card">
                <div class="flow-mini-tag ai">2. Bounded AI Assist</div>
                <p>PII scrubber strips tokens; LLM extracts typed JSON. If confidence &lt; 0.85 or enum invalid, escalate straight to Ops queue.</p>
              </div>
              <div class="flow-mini-card">
                <div class="flow-mini-tag">3. Deterministic Rule Commit</div>
                <p>Apex/Flow verifies ERP order match, checks return policy threshold (&le; $250 auto, &gt; $250 approval), creates Case, and logs trace ID.</p>
              </div>
            </div>
            <div class="worked-contract-bar">
              <span><strong>SCHEMA CONTRACT:</strong> { poId: string, reasonCode: "DAMAGED" | "SHORT_SHIP" | "BILLING", confidence: 0..1 }</span>
              <span><strong>RULE:</strong> Prompt proposes &middot; Code commits</span>
            </div>
          </div>

          <div class="anti-strip">
            <div class="anti-pill">
              <div class="anti-pill-kicker">Avoid Anti-Pattern 01</div>
              <p class="anti-pill-text"><strong>Automating broken data:</strong> Without canonical External IDs, workflows spawn split accounts twice as fast.</p>
            </div>
            <div class="anti-pill">
              <div class="anti-pill-kicker">Avoid Anti-Pattern 02</div>
              <p class="anti-pill-text"><strong>Prompt-owned math:</strong> Never let a model calculate discounts, taxes, prorations, or SLA cutoffs.</p>
            </div>
            <div class="anti-pill">
              <div class="anti-pill-kicker">Avoid Anti-Pattern 03</div>
              <p class="anti-pill-text"><strong>Silent exception drops:</strong> Unmonitored webhook failures erode team trust in week one.</p>
            </div>
          </div>
        </div>

        ${renderFooter(title, 1, 3)}
      </div>
    </section>
  `;

  const page2 = `
    <section class="page">
      <div class="page-inner">
        <div class="stack-sm">
          ${renderRunningHeader(title, "Decision Boundary & Reliability Checklist", 2, 3)}

          <div>
            ${renderSectionHead("02", "Deterministic Code vs. Bounded AI Decision Boundary", "Never let prompts own state", true)}
            <div class="diagram-frame tinted">
              ${renderBoundaryLaneSvg()}
            </div>
            <div class="grid-3" style="margin-top:7px;">
              <div class="owner-card">
                <div class="owner-card-title">Pricing, Totals &amp; SLAs</div>
                <div class="owner-line"><span class="badge-code">CODE</span>Formulas, Apex &amp; rule tables calculate exact totals and breach timestamps.</div>
                <div class="owner-line"><span class="badge-ai">AI</span>Drafts plain-language variance notes for human reviewers.</div>
              </div>
              <div class="owner-card">
                <div class="owner-card-title">Permissions &amp; Approvals</div>
                <div class="owner-line"><span class="badge-code">CODE</span>Role hierarchy, threshold tables &amp; immutable approval gates enforce access.</div>
                <div class="owner-line"><span class="badge-ai">AI</span>Prepares concise approval brief linking source CRM/ERP records.</div>
              </div>
              <div class="owner-card">
                <div class="owner-card-title">Inbound Docs &amp; Triage</div>
                <div class="owner-line"><span class="badge-code">CODE</span>Validates schema keys, deduplicates IDs &amp; assigns SLA queues.</div>
                <div class="owner-line"><span class="badge-ai">AI</span>Classifies intent, extracts typed JSON fields &amp; flags edge nuances.</div>
              </div>
            </div>
          </div>

          <div>
            ${renderSectionHead("03", "12-Point Production Reliability & AI Guardrail Checklist", "Design Review Sign-Off")}
            <div class="stack-sm">
              ${renderCheckGridDomain("Integration & Sync Safeguards (Pass 6 / 6 before go-live)", "CHECKS 01–06 · ___ / 6", [
                { id: "01", tag: "IDEMPOTENCY", lead: "Idempotent retries", detail: "Replaying a webhook or sync with the same external key never duplicates invoices or cases." },
                { id: "02", tag: "OUTBOX", lead: "Outbox after commit", detail: "Cross-system events publish strictly after the source transaction commits—never mid-save." },
                { id: "03", tag: "TRUTH OWNER", lead: "Explicit system of truth", detail: "Every shared field (status, pricing, tier) designates one owning system to resolve conflicts." },
                { id: "04", tag: "DEAD-LETTER", lead: "Explicit failure queues", detail: "Failed API calls land in an actionable exception queue with payload context—never silent logs." },
                { id: "05", tag: "RATE BUDGET", lead: "API & rate-limit budgets", detail: "Bulk updates batch cleanly and back off on 429/timeouts without starving core workflows." },
                { id: "06", tag: "DEADLINES", lead: "Timeout & deadline budgets", detail: "Every orchestration step enforces a strict timeout so stalled calls never exhaust workers." },
              ])}

              ${renderCheckGridDomain("AI Guardrail & Escalation Controls (Pass 6 / 6 before enabling autonomy)", "CHECKS 07–12 · ___ / 6", [
                { id: "07", tag: "SCHEMA GATE", crimson: true, lead: "Strict JSON output contracts", detail: "Model responses pass typed schema and enum validation before Flow or code reads them." },
                { id: "08", tag: "ESCALATION", crimson: true, lead: "Confidence-gated routing", detail: "Ambiguous classifications or low-confidence extractions route straight to human review." },
                { id: "09", tag: "APPROVAL", crimson: true, lead: "No unreviewed destructive writes", detail: "AI-suggested refunds, contract edits, or merges require explicit human confirmation." },
                { id: "10", tag: "PII SCRUB", crimson: true, lead: "PII & prompt sanitization", detail: "Credentials, payment tokens, and unrelated records are stripped before prompt assembly." },
                { id: "11", tag: "AUDIT TRACE", crimson: true, lead: "Immutable audit trace", detail: "Every decision logs input IDs, model/prompt version, rule path, timestamp, and outcome." },
                { id: "12", tag: "REGRESSION", crimson: true, lead: "Golden regression test set", detail: "Past production edge cases replay automatically in CI before prompt or rule edits ship." },
              ])}
            </div>
          </div>

          <div class="tally-bar">
            <div>
              <div class="tally-label">Engineering Guardrail Readiness Tally</div>
              <div class="tally-sub">Ship autonomous execution only when Integration Safeguards AND AI Guardrails score 12 / 12.</div>
            </div>
            <div class="tally-slots">
              <span class="tally-box">Sync: ___ / 6</span>
              <span>+</span>
              <span class="tally-box">Guardrails: ___ / 6</span>
              <span>=</span>
              <span class="tally-box total">TOTAL: ___ / 12</span>
            </div>
          </div>
        </div>

        ${renderFooter(title, 2, 3)}
      </div>
    </section>
  `;

  const page3 = `
    <section class="page">
      <div class="page-inner">
        <div class="stack">
          ${renderRunningHeader(title, "Target Pipeline & 2-Week Operations Blueprint", 3, 3)}

          <div>
            ${renderSectionHead("04", "Reference Target Architecture: Coordinated Exception-Driven Pipeline", "End-to-End Orchestration")}
            <div class="diagram-frame">
              ${renderTargetPipelineSvg()}
            </div>
            <div class="telemetry-strip">
              <div class="metric-card">
                <div class="metric-kicker">KPI 01 · INTAKE</div>
                <div class="metric-title">Idempotent Dedup %</div>
                <p class="metric-desc">Replay hits safely acknowledged without duplicate CRM/ERP child writes.</p>
              </div>
              <div class="metric-card">
                <div class="metric-kicker">KPI 02 · GUARDRAIL</div>
                <div class="metric-title">Human Escalation Rate</div>
                <p class="metric-desc">Share of items routed to manual review from schema/confidence cutoffs.</p>
              </div>
              <div class="metric-card">
                <div class="metric-kicker">KPI 03 · SYNC</div>
                <div class="metric-title">Outbox Latency p95</div>
                <p class="metric-desc">Time from DB commit to confirmed downstream acknowledgement &amp; retry count.</p>
              </div>
              <div class="metric-card">
                <div class="metric-kicker">KPI 04 · OPS SLA</div>
                <div class="metric-title">Exception Resolution Time</div>
                <p class="metric-desc">Median hours from dead-letter or Ops escalation until clean record closure.</p>
              </div>
            </div>
          </div>

          <div>
            ${renderSectionHead("05", "Common Production Failure Modes & Deterministic Mitigations", "Observed in the Field", true)}
            <div class="grid-3">
              <div class="risk-card">
                <div class="risk-kicker">Failure Mode 01</div>
                <div class="risk-title">Double-Write Split State</div>
                <p class="risk-body">Webhook timeouts trigger carrier retries while mid-save events leak partial updates between Salesforce and ERP.</p>
                <p class="risk-fix"><strong>Mitigation:</strong> Unique idempotency key per event + post-commit outbox table + external ID upsert lock.</p>
              </div>
              <div class="risk-card">
                <div class="risk-kicker">Failure Mode 02</div>
                <div class="risk-title">Unchecked Prompt Drift</div>
                <p class="risk-body">Model upgrades or prompt tweaks emit unexpected status strings or aggressive refund tiers that downstream Flows accept blindly.</p>
                <p class="risk-fix"><strong>Mitigation:</strong> Strict enum schema gate + golden edge-case CI evals + human approval threshold.</p>
              </div>
              <div class="risk-card">
                <div class="risk-kicker">Failure Mode 03</div>
                <div class="risk-title">Silent Queue Starvation</div>
                <p class="risk-body">Unbounded synchronous callouts exhaust Apex/worker concurrency during downstream 429s, halting unrelated revenue ops.</p>
                <p class="risk-fix"><strong>Mitigation:</strong> Per-step deadline budgets + jittered backoff + isolated dead-letter queue with owner paging.</p>
              </div>
            </div>
          </div>

          <div>
            ${renderSectionHead("06", "2-Week Fixed-Scope Operations Blueprint", "From Bottlenecks to Build Spec")}
            <div class="grid-2">
              <div class="scope-card">
                <h4>What Adroit Audits in Two Weeks</h4>
                <ul class="scope-list">
                  <li><span class="day-tag">DAYS 1–3</span><span>Shadow operators and trace manual CRM, ERP &amp; inbox reconciliation hours to rank true payback.</span></li>
                  <li><span class="day-tag">DAYS 4–6</span><span>Inspect Flows, webhooks, integration failure modes &amp; source-of-truth conflicts on target objects.</span></li>
                  <li><span class="day-tag crimson">DAYS 7–8</span><span>Define deterministic vs. bounded AI boundaries, JSON contracts &amp; human approval thresholds.</span></li>
                  <li><span class="day-tag">DAYS 9–10</span><span>Design exception queues, SLA telemetry dashboards &amp; prioritized sprint execution plan.</span></li>
                </ul>
              </div>
              <div class="scope-card">
                <h4>Artifacts Your Team Owns Afterward</h4>
                <ul class="scope-list">
                  <li><span class="day-tag">SPEC 01</span><span><strong>Ranked Automation Matrix:</strong> Workflows scored across volume, rework cost, blast radius &amp; data readiness.</span></li>
                  <li><span class="day-tag">SPEC 02</span><span><strong>Sync &amp; Retry Architecture:</strong> Idempotency keys, outbox pattern, deadlock handling &amp; DLQ ownership.</span></li>
                  <li><span class="day-tag crimson">SPEC 03</span><span><strong>AI Guardrail Contract:</strong> Typed schemas, PII scrubbing rules, confidence cutoffs &amp; eval suite starter.</span></li>
                  <li><span class="day-tag">SPEC 04</span><span><strong>Sprint-Ready Roadmap:</strong> Fixed deliverables your internal team or Adroit can build with zero lock-in.</span></li>
                </ul>
              </div>
            </div>
          </div>

          <div class="anti-strip">
            <div class="anti-pill" style="border-color:#DCE3EE;background:#F4F6FA;">
              <div class="anti-pill-kicker" style="color:#0B1D3A;">Prep Checklist · 01</div>
              <p class="anti-pill-text"><strong>Identify 2–3 high-pain workflows:</strong> Bring approximate weekly manual hours and involved systems.</p>
            </div>
            <div class="anti-pill" style="border-color:#DCE3EE;background:#F4F6FA;">
              <div class="anti-pill-kicker" style="color:#0B1D3A;">Prep Checklist · 02</div>
              <p class="anti-pill-text"><strong>Sample 5 messy payloads:</strong> Real edge-case emails or failed webhook examples reveal real guardrails.</p>
            </div>
            <div class="anti-pill" style="border-color:#DCE3EE;background:#F4F6FA;">
              <div class="anti-pill-kicker" style="color:#0B1D3A;">Prep Checklist · 03</div>
              <p class="anti-pill-text"><strong>Align exception owners:</strong> Name who triages blocked writes when confidence gates trigger.</p>
            </div>
          </div>

          ${renderCtaBand(
            "Ready to replace manual reconciliation with observable automation?",
            "Bring the single workflow costing your team the most weekly hours. We will map the deterministic core and safe AI boundaries together in a 45-minute working session.",
            "adroit.io/operational-intelligence",
          )}
        </div>

        ${renderFooter(title, 3, 3)}
      </div>
    </section>
  `;

  return wrapHtml(title, page1 + page2 + page3);
}

/* ============================================================================
 * BLUEPRINT 2: SALESFORCE & AGENTFORCE READINESS CHECKLIST
 * ============================================================================ */

function renderAgentforceStackSvg() {
  return `
    <svg viewBox="0 0 720 120" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="4-Layer Salesforce Agentforce Readiness Dependency Stack">
      <defs>
        <marker id="upArrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto">
          <path d="M 0 1 L 8 5 L 0 9 z" fill="#C8102E" />
        </marker>
      </defs>

      <!-- Foundation Banner Left -->
      <rect x="6" y="6" width="166" height="108" rx="5" fill="#0B1D3A" />
      <text x="16" y="25" font-family="SFMono-Regular,Consolas,monospace" font-size="7.5" font-weight="700" fill="#F48B9B">DEPENDENCY RULE</text>
      <text x="16" y="42" font-family="Georgia,serif" font-size="11.5" font-weight="700" fill="#FFFFFF">Agents amplify</text>
      <text x="16" y="56" font-family="Georgia,serif" font-size="11.5" font-weight="700" fill="#FFFFFF">org boundaries.</text>
      <text x="16" y="75" font-family="Arial,sans-serif" font-size="7.8" fill="#CBD5E1">Never deploy Layer 04</text>
      <text x="16" y="86" font-family="Arial,sans-serif" font-size="7.8" fill="#CBD5E1">until Layers 01–03 pass</text>
      <text x="16" y="97" font-family="Arial,sans-serif" font-size="7.8" fill="#CBD5E1">without tribal fixes.</text>

      <!-- 4 Horizontal Progression Layers -->
      <rect x="184" y="6" width="124" height="108" rx="5" fill="#F4F6FA" stroke="#0B1D3A" stroke-width="1.2" />
      <rect x="184" y="6" width="124" height="19" rx="4" fill="#132D54" />
      <text x="246" y="18.5" text-anchor="middle" font-family="SFMono-Regular,Consolas,monospace" font-size="7.5" font-weight="700" fill="#FFFFFF">LAYER 01 · DATA</text>
      <text x="193" y="40" font-family="Arial,sans-serif" font-size="8.6" font-weight="700" fill="#0B1D3A">Object Hygiene</text>
      <text x="193" y="54" font-family="Arial,sans-serif" font-size="7.6" fill="#334155">&bull; Canonical ownership</text>
      <text x="193" y="66" font-family="Arial,sans-serif" font-size="7.6" fill="#334155">&bull; Duplicate rules live</text>
      <text x="193" y="78" font-family="Arial,sans-serif" font-size="7.6" fill="#334155">&bull; Clean External IDs</text>
      <text x="193" y="90" font-family="Arial,sans-serif" font-size="7.6" fill="#334155">&bull; Controlled picklists</text>
      <text x="193" y="104" font-family="SFMono-Regular,Consolas,monospace" font-size="7" font-weight="700" fill="#132D54">CHECKS 01–05</text>

      <line x1="308" y1="60" x2="320" y2="60" stroke="#C8102E" stroke-width="1.5" marker-end="url(#upArrow)" />

      <rect x="323" y="6" width="124" height="108" rx="5" fill="#F4F6FA" stroke="#0B1D3A" stroke-width="1.2" />
      <rect x="323" y="6" width="124" height="19" rx="4" fill="#132D54" />
      <text x="385" y="18.5" text-anchor="middle" font-family="SFMono-Regular,Consolas,monospace" font-size="7.5" font-weight="700" fill="#FFFFFF">LAYER 02 · ACCESS</text>
      <text x="332" y="40" font-family="Arial,sans-serif" font-size="8.6" font-weight="700" fill="#0B1D3A">Sharing &amp; FLS</text>
      <text x="332" y="54" font-family="Arial,sans-serif" font-size="7.6" fill="#334155">&bull; Permission Set Groups</text>
      <text x="332" y="66" font-family="Arial,sans-serif" font-size="7.6" fill="#334155">&bull; Strict OWD baseline</text>
      <text x="332" y="78" font-family="Arial,sans-serif" font-size="7.6" fill="#334155">&bull; Scoped AI/API users</text>
      <text x="332" y="90" font-family="Arial,sans-serif" font-size="7.6" fill="#334155">&bull; Portal isolation</text>
      <text x="332" y="104" font-family="SFMono-Regular,Consolas,monospace" font-size="7" font-weight="700" fill="#132D54">CHECKS 06–10</text>

      <line x1="447" y1="60" x2="459" y2="60" stroke="#C8102E" stroke-width="1.5" marker-end="url(#upArrow)" />

      <rect x="462" y="6" width="124" height="108" rx="5" fill="#F4F6FA" stroke="#0B1D3A" stroke-width="1.2" />
      <rect x="462" y="6" width="124" height="19" rx="4" fill="#132D54" />
      <text x="524" y="18.5" text-anchor="middle" font-family="SFMono-Regular,Consolas,monospace" font-size="7.5" font-weight="700" fill="#FFFFFF">LAYER 03 · LOGIC</text>
      <text x="471" y="40" font-family="Arial,sans-serif" font-size="8.6" font-weight="700" fill="#0B1D3A">Flow &amp; Apex Surface</text>
      <text x="471" y="54" font-family="Arial,sans-serif" font-size="7.6" fill="#334155">&bull; One pattern/object</text>
      <text x="471" y="66" font-family="Arial,sans-serif" font-size="7.6" fill="#334155">&bull; Bulk-safe 200+ ops</text>
      <text x="471" y="78" font-family="Arial,sans-serif" font-size="7.6" fill="#334155">&bull; Retry/replay logs</text>
      <text x="471" y="90" font-family="Arial,sans-serif" font-size="7.6" fill="#334155">&bull; Git CI &amp; Apex tests</text>
      <text x="471" y="104" font-family="SFMono-Regular,Consolas,monospace" font-size="7" font-weight="700" fill="#132D54">CHECKS 11–15</text>

      <line x1="586" y1="60" x2="598" y2="60" stroke="#C8102E" stroke-width="1.5" marker-end="url(#upArrow)" />

      <rect x="601" y="6" width="113" height="108" rx="5" fill="#FEF7F8" stroke="#C8102E" stroke-width="1.4" />
      <rect x="601" y="6" width="113" height="19" rx="4" fill="#C8102E" />
      <text x="657" y="18.5" text-anchor="middle" font-family="SFMono-Regular,Consolas,monospace" font-size="7.5" font-weight="700" fill="#FFFFFF">LAYER 04 · AGENTS</text>
      <text x="609" y="40" font-family="Arial,sans-serif" font-size="8.6" font-weight="700" fill="#0B1D3A">Agentforce + D360</text>
      <text x="609" y="54" font-family="Arial,sans-serif" font-size="7.6" fill="#334155">&bull; Curated RAG docs</text>
      <text x="609" y="66" font-family="Arial,sans-serif" font-size="7.6" fill="#334155">&bull; Validated actions</text>
      <text x="609" y="78" font-family="Arial,sans-serif" font-size="7.6" fill="#334155">&bull; Prompt isolation</text>
      <text x="609" y="90" font-family="Arial,sans-serif" font-size="7.6" fill="#334155">&bull; Eval test suite</text>
      <text x="609" y="104" font-family="SFMono-Regular,Consolas,monospace" font-size="7" font-weight="700" fill="#C8102E">CHECKS 16–20</text>
    </svg>
  `;
}

function renderScoreGaugeAndRoadmapSvg() {
  return `
    <svg viewBox="0 0 720 156" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="90-Day Sequencing Track and Readiness Score Gauge">
      <defs>
        <marker id="roadArrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto">
          <path d="M 0 1 L 8 5 L 0 9 z" fill="#0B1D3A" />
        </marker>
      </defs>

      <!-- Score Bar Gauge -->
      <text x="6" y="14" font-family="SFMono-Regular,Consolas,monospace" font-size="7.8" font-weight="700" fill="#0B1D3A">READINESS SCORE SCALE (0 – 20 POINTS)</text>
      <rect x="6" y="21" width="318" height="22" rx="3" fill="#C8102E" />
      <text x="165" y="35" text-anchor="middle" font-family="SFMono-Regular,Consolas,monospace" font-size="8" font-weight="700" fill="#FFFFFF">0–9 PTS &middot; FOUNDATION FIRST</text>

      <rect x="328" y="21" width="212" height="22" rx="3" fill="#334155" />
      <text x="434" y="35" text-anchor="middle" font-family="SFMono-Regular,Consolas,monospace" font-size="8" font-weight="700" fill="#FFFFFF">10–15 PTS &middot; STABILIZE</text>

      <rect x="544" y="21" width="170" height="22" rx="3" fill="#0B1D3A" />
      <text x="629" y="35" text-anchor="middle" font-family="SFMono-Regular,Consolas,monospace" font-size="8" font-weight="700" fill="#FFFFFF">16–20 &middot; PILOT READY</text>

      <!-- 90-Day Sequencing Timeline -->
      <text x="6" y="65" font-family="SFMono-Regular,Consolas,monospace" font-size="7.8" font-weight="700" fill="#0B1D3A">90-DAY REMEDIATION &amp; PILOT SEQUENCE</text>

      <!-- Phase 1 -->
      <rect x="6" y="74" width="222" height="76" rx="5" fill="#F4F6FA" stroke="#0B1D3A" stroke-width="1.2" />
      <rect x="6" y="74" width="222" height="20" rx="4" fill="#0B1D3A" />
      <text x="14" y="87" font-family="SFMono-Regular,Consolas,monospace" font-size="7.8" font-weight="700" fill="#FFFFFF">PHASE 1 &middot; WEEKS 1–2</text>
      <text x="14" y="108" font-family="Arial,sans-serif" font-size="9" font-weight="700" fill="#0B1D3A">Org &amp; Agentforce Audit</text>
      <text x="14" y="121" font-family="Arial,sans-serif" font-size="7.6" fill="#334155">Exit Gate: Ranked risk register,</text>
      <text x="14" y="132" font-family="Arial,sans-serif" font-size="7.6" fill="#334155">permission map &amp; sequenced backlog</text>
      <text x="14" y="143" font-family="SFMono-Regular,Consolas,monospace" font-size="7" font-weight="700" fill="#C8102E">GATE 01 SIGNED OFF</text>

      <line x1="228" y1="112" x2="246" y2="112" stroke="#0B1D3A" stroke-width="1.6" marker-end="url(#roadArrow)" />

      <!-- Phase 2 -->
      <rect x="249" y="74" width="222" height="76" rx="5" fill="#F4F6FA" stroke="#0B1D3A" stroke-width="1.2" />
      <rect x="249" y="74" width="222" height="20" rx="4" fill="#132D54" />
      <text x="257" y="87" font-family="SFMono-Regular,Consolas,monospace" font-size="7.8" font-weight="700" fill="#FFFFFF">PHASE 2 &middot; WEEKS 3–6</text>
      <text x="257" y="108" font-family="Arial,sans-serif" font-size="9" font-weight="700" fill="#0B1D3A">Foundation Hardening</text>
      <text x="257" y="121" font-family="Arial,sans-serif" font-size="7.6" fill="#334155">Exit Gate: Single Flow/Apex pattern,</text>
      <text x="257" y="132" font-family="Arial,sans-serif" font-size="7.6" fill="#334155">tightened OWD/FLS &amp; bulk tests passing</text>
      <text x="257" y="143" font-family="SFMono-Regular,Consolas,monospace" font-size="7" font-weight="700" fill="#132D54">GATE 02 SANDBOX VERIFIED</text>

      <line x1="471" y1="112" x2="489" y2="112" stroke="#0B1D3A" stroke-width="1.6" marker-end="url(#roadArrow)" />

      <!-- Phase 3 -->
      <rect x="492" y="74" width="222" height="76" rx="5" fill="#FEF7F8" stroke="#C8102E" stroke-width="1.3" />
      <rect x="492" y="74" width="222" height="20" rx="4" fill="#C8102E" />
      <text x="500" y="87" font-family="SFMono-Regular,Consolas,monospace" font-size="7.8" font-weight="700" fill="#FFFFFF">PHASE 3 &middot; WEEKS 7–12</text>
      <text x="500" y="108" font-family="Arial,sans-serif" font-size="9" font-weight="700" fill="#0B1D3A">Scoped Agentforce Pilot</text>
      <text x="500" y="121" font-family="Arial,sans-serif" font-size="7.6" fill="#334155">Exit Gate: Bounded actions live for</text>
      <text x="500" y="132" font-family="Arial,sans-serif" font-size="7.6" fill="#334155">pilot cohort with eval metrics &amp; escalation</text>
      <text x="500" y="143" font-family="SFMono-Regular,Consolas,monospace" font-size="7" font-weight="700" fill="#C8102E">GATE 03 KPI BASELINE MET</text>
    </svg>
  `;
}

function buildSalesforcePdfHtml(logoUri) {
  const title = "Salesforce & Agentforce Readiness Checklist";

  const page1 = `
    <section class="page">
      <div>
        ${renderCoverBanner(
          logoUri,
          "Salesforce Platform Strategy",
          ["Executive Readiness Rubric", "20-Point Audit", "3-Page Spec"],
          "20-Point Diagnostic & Architecture Rubric",
          title,
          "Score your production Salesforce org before committing budget to Agentforce, AI assistants, or multi-cloud integration work. Check each criterion that cleanly passes without tribal-knowledge workarounds.",
        )}
      </div>

      <div class="page-body">
        <div class="stack-sm">
          ${renderPrinciplesStrip([
            {
              kicker: "Foundation 01",
              title: "Clean Identity & Keys",
              body: "Trusted External IDs, active record owners, and duplicate rules ensure agents read one customer truth.",
            },
            {
              kicker: "Foundation 02",
              title: "Least-Privilege Scope",
              body: "Permission Set Groups and tight FLS keep PII, margin, and internal notes isolated from external prompts.",
            },
            {
              kicker: "Foundation 03",
              title: "Predictable Automation",
              body: "Single Flow/Apex orchestration per object guarantees bulk safety and clean error visibility under AI invocation.",
            },
          ])}

          <div class="diagram-frame">
            ${renderAgentforceStackSvg()}
          </div>

          ${renderCheckGridDomain(
            "Domain 1 · Object Model & Data Hygiene",
            "CHECKS 01–05 · ___ / 5",
            [
              { id: "01", tag: "OWNERSHIP", lead: "Canonical record ownership", detail: "Account, Contact, Opportunity, and Case map to active teams with zero orphan queues." },
              { id: "02", tag: "DUPLICATES", lead: "Duplicate control enforced", detail: "Matching and duplicate rules block split customer histories across clouds." },
              { id: "03", tag: "SCHEMA", lead: "Schema discipline", detail: "Custom objects and fields carry descriptions and owners; retired fields deprecate cleanly." },
              { id: "04", tag: "EXT KEYS", lead: "Clean cross-system IDs", detail: "External IDs bind Salesforce cleanly to ERP, billing, or product telemetry without fuzzy names." },
              { id: "05", tag: "PICKLISTS", lead: "Lookup vs. picklist sanity", detail: "Segmentation fields use controlled values instead of inconsistent free-text rep notes." },
            ],
            {
              label: "Domain 1 Gate",
              text: "Fewer than 4/5 here means Data 360 identity resolution and RAG grounding will surface duplicate or stale context.",
            },
          )}

          ${renderCheckGridDomain(
            "Domain 2 · Permissions, Profiles & Sharing Boundaries",
            "CHECKS 06–10 · ___ / 5",
            [
              { id: "06", tag: "PSG MODEL", crimson: true, lead: "Permission-set-led security", detail: "Access relies on Permission Sets and Groups instead of sprawling cloned Profiles." },
              { id: "07", tag: "OWD RULES", lead: "Strict OWD baseline", detail: "Organization-Wide Defaults enforce true need-to-know boundaries on sensitive records." },
              { id: "08", tag: "SERVICE USER", crimson: true, lead: "Scoped API & agent users", detail: "Integrations and Agentforce run on dedicated least-privilege users—never shared SysAdmin." },
              { id: "09", tag: "FLS AUDIT", crimson: true, lead: "Field-level security audit", detail: "PII, pricing, margin, and compliance fields are locked via FLS before agents read objects." },
              { id: "10", tag: "PORTALS", lead: "External & portal isolation", detail: "Experience Cloud external roles cannot reach internal notes, tasks, or private objects." },
            ],
            {
              label: "Domain 2 Gate",
              text: "AI agents inherit the executing user's permissions. Audit FLS and external portal sharing before any external rollout.",
            },
          )}
        </div>

        ${renderFooter(title, 1, 3)}
      </div>
    </section>
  `;

  const page2 = `
    <section class="page">
      <div class="page-inner">
        <div class="stack-sm">
          ${renderRunningHeader(title, "Domains 3 & 4 · Common Pitfalls", 2, 3)}

          ${renderCheckGridDomain(
            "Domain 3 · Flow, Apex & Integration Debt",
            "CHECKS 11–15 · ___ / 5",
            [
              { id: "11", tag: "CONSOLIDATION", lead: "Single pattern per object", detail: "Legacy Workflow Rules and Process Builders are retired into predictable Flow/Apex handlers." },
              { id: "12", tag: "BULK SAFE", lead: "Bulk-safe triggers & Flow loops", detail: "200+ record data loads complete cleanly with zero SOQL/DML governor limit or row-lock failures." },
              { id: "13", tag: "REPLAY LOGS", lead: "Explicit failure recovery", detail: "Outbound callouts and Platform Events log failures with replay visibility instead of dropping updates." },
              { id: "14", tag: "GIT / CI", lead: "Version-controlled metadata", detail: "Changes promote through Git and sandboxes—never untracked live production edits." },
              { id: "15", tag: "TEST SUITE", lead: "Healthy Apex test safety net", detail: "Core logic ships fast assertion-backed tests free of brittle org-data dependencies." },
            ],
            {
              label: "Domain 3 Gate",
              text: "Competing Flows trigger unpredictable side effects when an Agentforce action updates a single field.",
            },
          )}

          ${renderCheckGridDomain(
            "Domain 4 · Agentforce & Data 360 Prerequisites",
            "CHECKS 16–20 · ___ / 5",
            [
              { id: "16", tag: "RAG HYGIENE", crimson: true, lead: "Grounding content hygiene", detail: "Knowledge articles, case notes, and files for RAG or Data 360 search are current and de-duplicated." },
              { id: "17", tag: "ACTION API", crimson: true, lead: "Deterministic action contracts", detail: "Agent-invocable Flows and Apex validate inputs strictly and require confirmation before writes." },
              { id: "18", tag: "PROMPT BOUND", crimson: true, lead: "Prompt & data boundary rules", detail: "Prompt templates never mix privileged internal context with external customer responses." },
              { id: "19", tag: "KPI BASELINE", lead: "Measurable baseline & guardrails", detail: "Handle time, deflection, and cycle time baselines exist alongside clear human handoff triggers." },
              { id: "20", tag: "EVAL SUITE", crimson: true, lead: "Sandbox eval suite ready", detail: "Expected topics, off-limits requests, and adversarial inputs run cleanly prior to production launch." },
            ],
            {
              label: "Domain 4 Gate",
              text: "Define off-limits topics and deterministic confirmation dialogs before turning on customer-facing agents.",
            },
          )}

          <div>
            ${renderSectionHead("05", "Three Pre-Agentforce Failure Modes to Catch Early", "Why Architecture Precedes AI", true)}
            <div class="grid-3">
              <div class="risk-card">
                <div class="risk-kicker">Pitfall 01</div>
                <div class="risk-title">Permission Sprawl Leakage</div>
                <p class="risk-body">Over-permissive Profiles let prompt grounding summarize internal margin notes or executive escalations to external portal users.</p>
                <p class="risk-fix"><strong>Fix:</strong> Enforce Permission Set Groups + dedicated low-privilege agent user + FLS audit first.</p>
              </div>
              <div class="risk-card">
                <div class="risk-kicker">Pitfall 02</div>
                <div class="risk-title">Cascade Flow Collisions</div>
                <p class="risk-body">An agent updates Case status and fires three undocumented Process Builders and Flows that loop into SOQL limits or bad webhooks.</p>
                <p class="risk-fix"><strong>Fix:</strong> Consolidate onto one Flow/Apex orchestration pattern per core object with bulk tests.</p>
              </div>
              <div class="risk-card">
                <div class="risk-kicker">Pitfall 03</div>
                <div class="risk-title">Stale Knowledge Grounding</div>
                <p class="risk-body">Indexing five years of outdated PDFs and resolved internal tickets causes Data 360 search to cite deprecated pricing policies.</p>
                <p class="risk-fix"><strong>Fix:</strong> Prune Knowledge corpus by publish status, owner, and freshness tag prior to RAG indexing.</p>
              </div>
            </div>
          </div>

          <div class="tally-bar">
            <div>
              <div class="tally-label">Org Score Calculator (Transfer total to Page 3)</div>
              <div class="tally-sub">Count 1 point per passing check across Domains 1–4. Any "No" marks a specific sprint item.</div>
            </div>
            <div class="tally-slots">
              <span class="tally-box">D1: __/5</span>
              <span class="tally-box">D2: __/5</span>
              <span class="tally-box">D3: __/5</span>
              <span class="tally-box">D4: __/5</span>
              <span class="tally-box total">TOTAL: ___ / 20</span>
            </div>
          </div>
        </div>

        ${renderFooter(title, 2, 3)}
      </div>
    </section>
  `;

  const page3 = `
    <section class="page">
      <div class="page-inner">
        <div class="stack">
          ${renderRunningHeader(title, "Score Interpretation & 90-Day Roadmap", 3, 3)}

          <div>
            ${renderSectionHead("06", "Score Interpretation & 90-Day Sequencing Track", "Prioritize Foundation Before Add-Ons")}
            <div class="diagram-frame">
              ${renderScoreGaugeAndRoadmapSvg()}
            </div>
            <div class="grid-3" style="margin-top:8px;">
              <div class="band-card">
                <div class="band-range">16 – 20 / 20 · PILOT READY</div>
                <div class="band-title">Launch Bounded Pilot</div>
                <p class="band-body">Object boundaries, sharing, and Flow/Apex discipline are sound. Scope a tightly bounded Agentforce pilot against verified baseline KPIs.</p>
              </div>
              <div class="band-card mid">
                <div class="band-range">10 – 15 / 20 · STABILIZE &amp; SEQUENCE</div>
                <div class="band-title">Harden One Target Domain</div>
                <p class="band-body">Pick one high-value process (e.g., Case Triage), close its exact FLS and Flow consolidation gaps, then layer AI onto verified records.</p>
              </div>
              <div class="band-card crimson">
                <div class="band-range">0 – 9 / 20 · FOUNDATION FIRST</div>
                <div class="band-title">Pause Add-On Spend</div>
                <p class="band-body">Freeze new AI licensing until a 2-week architecture audit unwinds legacy Process Builders, permission sprawl, and duplicate object debt.</p>
              </div>
            </div>
          </div>

          <div>
            ${renderSectionHead("07", "2-Week Fixed-Scope Platform Strategy Audit", "Actionable Without Vendor Lock-In")}
            <div class="grid-2">
              <div class="scope-card">
                <h4>What Adroit Reviews in Two Weeks</h4>
                <ul class="scope-list">
                  <li><span class="day-tag">DAYS 1–3</span><span>Core object schema, external IDs, ownership queues &amp; duplicate paths across clouds.</span></li>
                  <li><span class="day-tag">DAYS 4–6</span><span>Record-triggered Flows, legacy automations, Apex trigger order &amp; integration replay hotspots.</span></li>
                  <li><span class="day-tag crimson">DAYS 7–8</span><span>Profiles, Permission Set Groups, FLS, OWD sharing &amp; Agentforce/Data 360 action contracts.</span></li>
                  <li><span class="day-tag">DAYS 9–10</span><span>Git/sandbox release pipeline, deployment failures &amp; prioritized 90-day sequence.</span></li>
                </ul>
              </div>
              <div class="scope-card">
                <h4>What Your Team Owns Afterward</h4>
                <ul class="scope-list">
                  <li><span class="day-tag">OUT 01</span><span><strong>Written Org Scorecard:</strong> Evidence-backed findings mapped directly to Salesforce metadata API names.</span></li>
                  <li><span class="day-tag">OUT 02</span><span><strong>90-Day Remediation Plan:</strong> Sequenced fixes distinguishing urgent P0 stability from deferrable polish.</span></li>
                  <li><span class="day-tag crimson">OUT 03</span><span><strong>Safe-Pilot Guardrail Brief:</strong> Permission scoping, action validation specs &amp; RAG corpus rules.</span></li>
                  <li><span class="day-tag">OUT 04</span><span><strong>Build-vs-Defer Clarity:</strong> Clear technical plan your team or Adroit can execute independently.</span></li>
                </ul>
              </div>
            </div>
          </div>

          <div>
            ${renderSectionHead("08", "Before Kickoff: 4 Items That Accelerate Week 1", "Pre-Engagement Prep")}
            <div class="grid-4">
              <div class="gate-card">
                <div class="gate-card-title">01 · Sandbox Access</div>
                <p class="gate-card-body">Read-only metadata &amp; Flow access in a recent Partial/Full sandbox plus Git repo visibility.</p>
              </div>
              <div class="gate-card">
                <div class="gate-card-title">02 · Top 3 Use Cases</div>
                <p class="gate-card-body">Concrete Case, Quote, or Service workflows you hope Agentforce will assist first.</p>
              </div>
              <div class="gate-card">
                <div class="gate-card-title">03 · Security Boundary</div>
                <p class="gate-card-body">List of PII, margin, or internal note fields that external or AI users must never surface.</p>
              </div>
              <div class="gate-card">
                <div class="gate-card-title">04 · Baseline Metrics</div>
                <p class="gate-card-body">Current handle time, deflection, or deployment failure logs to anchor pilot KPIs.</p>
              </div>
            </div>
          </div>

          ${renderCtaBand(
            "Want an objective second set of eyes on your Salesforce org?",
            "Share your current pain points and timeline in a 45-minute discovery session. No bloated pitch decks—just concrete architecture clarity.",
            "adroit.io/platform-strategy",
          )}
        </div>

        ${renderFooter(title, 3, 3)}
      </div>
    </section>
  `;

  return wrapHtml(title, page1 + page2 + page3);
}

/* ============================================================================
 * BLUEPRINT 3: DIGITAL EXPERIENCE & SALESFORCE LEAD-FLOW AUDIT CHECKLIST
 * ============================================================================ */

function renderLeadFlowChainSvg() {
  return `
    <svg viewBox="0 0 720 124" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Digital Experience Delivery and Salesforce Lead-Flow Chain">
      <defs>
        <marker id="dxArrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto">
          <path d="M 0 1 L 8 5 L 0 9 z" fill="#0B1D3A" />
        </marker>
      </defs>

      <!-- Stage 1 -->
      <rect x="6" y="8" width="160" height="72" rx="5" fill="#F4F6FA" stroke="#0B1D3A" stroke-width="1.2" />
      <rect x="6" y="8" width="160" height="18" rx="4" fill="#132D54" />
      <text x="14" y="20" font-family="SFMono-Regular,Consolas,monospace" font-size="7.4" font-weight="700" fill="#FFFFFF">01 · ACQUISITION</text>
      <text x="14" y="38" font-family="Arial,sans-serif" font-size="8.6" font-weight="700" fill="#0B1D3A">Buyer &amp; UTM Signal</text>
      <text x="14" y="51" font-family="Arial,sans-serif" font-size="7.5" fill="#334155">Clear above-the-fold ICP,</text>
      <text x="14" y="62" font-family="Arial,sans-serif" font-size="7.5" fill="#334155">UTM tags &amp; service intent</text>
      <text x="14" y="73" font-family="Arial,sans-serif" font-size="7.5" fill="#334155">preserved across routes</text>

      <line x1="166" y1="44" x2="184" y2="44" stroke="#0B1D3A" stroke-width="1.5" marker-end="url(#dxArrow)" />

      <!-- Stage 2 -->
      <rect x="187" y="8" width="166" height="72" rx="5" fill="#F4F6FA" stroke="#0B1D3A" stroke-width="1.2" />
      <rect x="187" y="8" width="166" height="18" rx="4" fill="#132D54" />
      <text x="195" y="20" font-family="SFMono-Regular,Consolas,monospace" font-size="7.4" font-weight="700" fill="#FFFFFF">02 · EDGE DELIVERY</text>
      <text x="195" y="38" font-family="Arial,sans-serif" font-size="8.6" font-weight="700" fill="#0B1D3A">Static / ISR + Proof</text>
      <text x="195" y="51" font-family="Arial,sans-serif" font-size="7.5" fill="#334155">CDN HTML, bounded JS,</text>
      <text x="195" y="62" font-family="Arial,sans-serif" font-size="7.5" fill="#334155">zero CLS &amp; live technical</text>
      <text x="195" y="73" font-family="Arial,sans-serif" font-size="7.5" fill="#334155">articles / case artifacts</text>

      <line x1="353" y1="44" x2="371" y2="44" stroke="#0B1D3A" stroke-width="1.5" marker-end="url(#dxArrow)" />

      <!-- Stage 3 -->
      <rect x="374" y="8" width="166" height="72" rx="5" fill="#FEF7F8" stroke="#C8102E" stroke-width="1.3" />
      <rect x="374" y="8" width="166" height="18" rx="4" fill="#C8102E" />
      <text x="382" y="20" font-family="SFMono-Regular,Consolas,monospace" font-size="7.4" font-weight="700" fill="#FFFFFF">03 · ACCESSIBLE GATE</text>
      <text x="382" y="38" font-family="Arial,sans-serif" font-size="8.6" font-weight="700" fill="#0B1D3A">WCAG Form + Security</text>
      <text x="382" y="51" font-family="Arial,sans-serif" font-size="7.5" fill="#334155">320px reflow, ARIA status,</text>
      <text x="382" y="62" font-family="Arial,sans-serif" font-size="7.5" fill="#334155">origin check, rate limit &amp;</text>
      <text x="382" y="73" font-family="Arial,sans-serif" font-size="7.5" fill="#334155">fail-closed bot checks</text>

      <line x1="540" y1="44" x2="558" y2="44" stroke="#0B1D3A" stroke-width="1.5" marker-end="url(#dxArrow)" />

      <!-- Stage 4 -->
      <rect x="561" y="8" width="153" height="72" rx="5" fill="#0B1D3A" />
      <rect x="561" y="8" width="153" height="18" rx="4" fill="#132D54" />
      <text x="569" y="20" font-family="SFMono-Regular,Consolas,monospace" font-size="7.4" font-weight="700" fill="#F48B9B">04 · CRM HANDOFF</text>
      <text x="569" y="38" font-family="Arial,sans-serif" font-size="8.6" font-weight="700" fill="#FFFFFF">Durable CRM Routing</text>
      <text x="569" y="51" font-family="Arial,sans-serif" font-size="7.5" fill="#CBD5E1">Persist lead durably first,</text>
      <text x="569" y="62" font-family="Arial,sans-serif" font-size="7.5" fill="#CBD5E1">pass pre-scoped context,</text>
      <text x="569" y="73" font-family="Arial,sans-serif" font-size="7.5" fill="#CBD5E1">notify owner immediately</text>

      <!-- Bottom Leak Warning Strip -->
      <rect x="6" y="88" width="708" height="30" rx="4" fill="#F8FAFC" stroke="#DCE3EE" stroke-width="1" />
      <text x="16" y="101" font-family="SFMono-Regular,Consolas,monospace" font-size="7.2" font-weight="700" fill="#C8102E">COMMON DROP POINTS:</text>
      <text x="115" y="101" font-family="Arial,sans-serif" font-size="7.6" fill="#334155">Vague hero copy bounces high-intent buyers &middot; Heavy client JS stalls mobile LCP &middot; Broken webhook drops unlogged leads</text>
      <text x="16" y="112" font-family="SFMono-Regular,Consolas,monospace" font-size="7" fill="#64748B">ADROIT STANDARD: Every public route and Experience Cloud portal must pass all 4 stages with zero silent failure.</text>
    </svg>
  `;
}

function buildDigitalPdfHtml(logoUri) {
  const title = "Digital Experience & Salesforce Lead-Flow Audit Checklist";

  const page1 = `
    <section class="page">
      <div>
        ${renderCoverBanner(
          logoUri,
          "Digital Experience",
          ["Conversion, UX & CRM Audit", "20-Point Rubric", "3-Page Spec"],
          "20-Point Web & Salesforce Portal Audit Rubric",
          title,
          "Evaluate whether your public marketing site or Salesforce Experience Cloud portal earns buyer trust, loads fast on mobile, meets WCAG 2.2 AA accessibility baselines, and passes clean lead context into CRM.",
        )}
      </div>

      <div class="page-body">
        <div class="stack-sm">
          ${renderPrinciplesStrip([
            {
              kicker: "Standard 01",
              title: "Static / ISR Speed",
              body: "Marketing and documentation pages stream fast pre-rendered HTML from the CDN instead of blocking on cold runtime queries.",
            },
            {
              kicker: "Standard 02",
              title: "WCAG 2.2 AA Baseline",
              body: "Verified contrast, full keyboard navigation, 320px reflow, and ARIA status feedback ship built in—not patched post-launch.",
            },
            {
              kicker: "Standard 03",
              title: "Zero-Drop CRM Routing",
              body: "Every form submission persists durably before downstream webhooks and transfers UTM plus service context cleanly.",
            },
          ])}

          <div class="diagram-frame">
            ${renderLeadFlowChainSvg()}
          </div>

          ${renderCheckGridDomain(
            "Domain 1 · Buyer Clarity & Conversion Architecture",
            "CHECKS 01–05 · ___ / 5",
            [
              { id: "01", tag: "POSITIONING", lead: "Immediate positioning", detail: "Above-the-fold copy explains what you build, who you serve, and why it matters—zero buzzwords." },
              { id: "02", tag: "STARTER PATH", lead: "Low-friction starter path", detail: "Skeptical buyers get bounded offers (blueprint, checklist, 2-week audit) beside major project CTAs." },
              { id: "03", tag: "PROOF", lead: "Proof before the pitch", detail: "Field Notes, reference specs, or live tools let technical buyers verify competence upfront." },
              { id: "04", tag: "MOBILE UX", lead: "Clean mobile ergonomics", detail: "Menus, dropdowns, and sticky bars have zero horizontal overflow or cramped tap targets." },
              { id: "05", tag: "CTA MATCH", lead: "Honest CTA expectations", detail: "Button copy matches destination faithfully (forms promise follow-up; schedulers promise booking)." },
            ],
            {
              label: "Conversion Lens",
              text: "Technical buyers bounce inside 10 seconds when agency jargon hides actual capabilities and concrete delivery proof.",
            },
          )}

          ${renderCheckGridDomain(
            "Domain 2 · Core Web Vitals & Rendering Hygiene",
            "CHECKS 06–10 · ___ / 5",
            [
              { id: "06", tag: "PRERENDER", lead: "Prerendered public pages", detail: "Marketing and article routes serve static or ISR CDN HTML instead of SSR database waterfalls." },
              { id: "07", tag: "JS BUDGET", lead: "Bounded client JS bundles", detail: "Interactive islands remain isolated; heavy charts, audio, or editors lazy-load on demand." },
              { id: "08", tag: "ZERO CLS", lead: "Optimized images & zero CLS", detail: "Media ships modern WebP/AVIF sizing with locked aspect ratios so layout never jumps." },
              { id: "09", tag: "PUBLISH CI", lead: "Predictable LWR / Next.js publish", detail: "Builds, cache invalidation, and CDN headers run deterministically on every deploy." },
              { id: "10", tag: "RESILIENCE", lead: "Zero broken third-party blocks", detail: "Fonts, analytics, and widgets degrade gracefully under slow networks or privacy blockers." },
            ],
            {
              label: "Vitals Gate",
              text: "Client-side hydration bloat hurts INP and mobile conversion hardest on first-touch paid or organic landing pages.",
            },
          )}
        </div>

        ${renderFooter(title, 1, 3)}
      </div>
    </section>
  `;

  const page2 = `
    <section class="page">
      <div class="page-inner">
        <div class="stack-sm">
          ${renderRunningHeader(title, "Domains 3 & 4 · Architecture Fit", 2, 3)}

          ${renderCheckGridDomain(
            "Domain 3 · WCAG 2.2 Accessibility & Security Headers",
            "CHECKS 11–15 · ___ / 5",
            [
              { id: "11", tag: "REFLOW", lead: "Reflow at 320px & 200% zoom", detail: "Grids, tables, and code blocks adapt cleanly without clipped controls or horizontal scroll." },
              { id: "12", tag: "KEYBOARD", lead: "Keyboard-operable navigation", detail: "Tab order, focus rings, Escape close, and dialog focus restore work end to end without mouse." },
              { id: "13", tag: "CONTRAST", lead: "Color contrast verified", detail: "Buttons, muted metadata, links, and dark/light themes pass WCAG AA contrast ratios." },
              { id: "14", tag: "HEADERS", crimson: true, lead: "Hardened HTTP security headers", detail: "CSP, HSTS, X-Content-Type-Options, and strict origin checks protect public and portal routes." },
              { id: "15", tag: "ANTI-BOT", crimson: true, lead: "Fail-closed bot protection", detail: "Honeypots, rate limits, and validation stop automated spam without locking out real prospects." },
            ],
            {
              label: "Security & A11y Gate",
              text: "Public form routes should reject forged cross-site origins and malformed inputs before touching CRM or email APIs.",
            },
          )}

          ${renderCheckGridDomain(
            "Domain 4 · Salesforce Lead Capture, Attribution & Routing",
            "CHECKS 16–20 · ___ / 5",
            [
              { id: "16", tag: "DURABILITY", crimson: true, lead: "Guaranteed lead delivery", detail: "Submissions log durably and alert owners even when downstream CRM webhooks blip." },
              { id: "17", tag: "ATTRIBUTION", lead: "Clean UTM & source capture", detail: "Referrer, campaign parameters, and page slug map cleanly onto Lead/Inquiry fields." },
              { id: "18", tag: "PRE-SCOPE", lead: "Pre-scoped routing context", detail: "Service CTAs pre-select service intent on /contact so buyers never repeat themselves." },
              { id: "19", tag: "ARIA LIVE", lead: "Accessible form feedback", detail: "Validation errors and confirmations announce cleanly via ARIA status/live regions." },
              { id: "20", tag: "TELEMETRY", lead: "Consistent analytics events", detail: "Search, blueprint downloads, and form conversions record crisp metrics without double-fires." },
            ],
            {
              label: "CRM Handoff Gate",
              text: "Decouple form acceptance from synchronous CRM calls so transient Salesforce API hiccups never lose a lead.",
            },
          )}

          <div>
            ${renderSectionHead("05", "Architecture Fit Check: Next.js vs. Salesforce Experience Cloud (LWR)", "Choose Based on Buyer & Auth Boundary")}
            <div class="grid-2">
              <div class="owner-card">
                <div class="owner-card-title">Choose Next.js + Vercel When You Need:</div>
                <div class="owner-line"><span class="badge-code">FIT</span>Public marketing, editorial hubs, interactive tools &amp; sub-second CDN TTFB.</div>
                <div class="owner-line"><span class="badge-code">DATA</span>Multi-system API orchestration + clean async sync into Salesforce CRM.</div>
                <div class="owner-line"><span class="badge-code">TEAM</span>Rapid frontend iteration in TypeScript with CI tests &amp; instant previews.</div>
              </div>
              <div class="owner-card">
                <div class="owner-card-title">Choose Experience Cloud (LWR) When You Need:</div>
                <div class="owner-line"><span class="badge-ai">FIT</span>Authenticated customer/partner portals bound tightly to Salesforce Sharing &amp; OWD.</div>
                <div class="owner-line"><span class="badge-ai">DATA</span>Native Flow screens, Knowledge entitlements &amp; Case/Order self-service in-org.</div>
                <div class="owner-line"><span class="badge-ai">TEAM</span>CRM-administered access policies without duplicating auth or session stores.</div>
              </div>
            </div>
          </div>

          <div>
            ${renderSectionHead("06", "Three High-Cost Lead-Flow Leaks We Find Most Often", "Fix Pipeline Drop-Offs", true)}
            <div class="grid-3">
              <div class="risk-card">
                <div class="risk-kicker">Leak 01</div>
                <div class="risk-title">Synchronous Webhook Drops</div>
                <p class="risk-body">Forms return errors or silently lose prospect inquiries whenever a third-party CRM endpoint times out.</p>
                <p class="risk-fix"><strong>Fix:</strong> Persist submissions to durable storage/alerts first, then sync CRM asynchronously.</p>
              </div>
              <div class="risk-card">
                <div class="risk-kicker">Leak 02</div>
                <div class="risk-title">Slow Cold-Boot Landing Pages</div>
                <p class="risk-body">Shipping megabytes of unsplit JS or blocking SSR on unindexed queries stalls mobile visitors before scroll.</p>
                <p class="risk-fix"><strong>Fix:</strong> Serve statically prerendered/ISR HTML and isolate interactive islands cleanly.</p>
              </div>
              <div class="risk-card">
                <div class="risk-kicker">Leak 03</div>
                <div class="risk-title">Generic Unrouted Inquiries</div>
                <p class="risk-body">Buyers click a specific capability CTA, hit a blank generic form, and drop off—or land in the wrong queue.</p>
                <p class="risk-fix"><strong>Fix:</strong> Pre-scope <code style="font-size:7.6px;">?service=</code> intent into CRM attribution fields automatically.</p>
              </div>
            </div>
          </div>

          <div class="tally-bar">
            <div>
              <div class="tally-label">Web &amp; Lead-Flow Audit Score (Use on Page 3 Triage)</div>
              <div class="tally-sub">Any failing item in Domains 1–4 maps directly to a P0, P1, or P2 remediation sprint.</div>
            </div>
            <div class="tally-slots">
              <span class="tally-box">D1: __/5</span>
              <span class="tally-box">D2: __/5</span>
              <span class="tally-box">D3: __/5</span>
              <span class="tally-box">D4: __/5</span>
              <span class="tally-box total">TOTAL: ___ / 20</span>
            </div>
          </div>
        </div>

        ${renderFooter(title, 2, 3)}
      </div>
    </section>
  `;

  const page3 = `
    <section class="page">
      <div class="page-inner">
        <div class="stack">
          ${renderRunningHeader(title, "Priority Triage & Audited Delivery Standard", 3, 3)}

          <div>
            ${renderSectionHead("07", "Conversion & Engineering Priority Triage Ladder", "Fix Revenue Leaks First", true)}
            <div class="stack-sm">
              <div class="triage-row">
                <div class="triage-badge p0">P0 &middot; FIX NOW<br />WEEK 1</div>
                <div>
                  <div class="triage-col-title">Observed Symptom</div>
                  <div class="triage-col-text">Broken contact/blueprint forms, silently dropped CRM leads, blocked mobile nav, or vague above-the-fold positioning.</div>
                </div>
                <div>
                  <div class="triage-col-title">Actionable Engineering Fix</div>
                  <div class="triage-col-text"><strong>Stabilize Lead Pipeline First:</strong> Add durable persistence + owner alerts, fix mobile viewport traps, and sharpen hero CTA clarity.</div>
                </div>
              </div>

              <div class="triage-row">
                <div class="triage-badge p1">P1 &middot; SPRINT 1<br />WEEKS 2–4</div>
                <div>
                  <div class="triage-col-title">Observed Symptom</div>
                  <div class="triage-col-text">Slow mobile LCP/INP, oversized client JavaScript bundles, missing security headers, or WCAG keyboard/contrast gaps.</div>
                </div>
                <div>
                  <div class="triage-col-title">Actionable Engineering Fix</div>
                  <div class="triage-col-text"><strong>Upgrade Core Delivery:</strong> Prerender public routes statically/ISR, code-split heavy islands, enforce CSP/HSTS &amp; automated a11y checks.</div>
                </div>
              </div>

              <div class="triage-row">
                <div class="triage-badge p2">P2 &middot; SPRINT 2<br />WEEKS 5–8</div>
                <div>
                  <div class="triage-col-title">Observed Symptom</div>
                  <div class="triage-col-text">Missing UTM attribution, weak technical proof before forms, or generic CRM queues without service intent context.</div>
                </div>
                <div>
                  <div class="triage-col-title">Actionable Engineering Fix</div>
                  <div class="triage-col-text"><strong>Close Attribution Loop:</strong> Wire contextual case/article proof, pass <code style="font-size:7.8px;">?service=</code> intent into CRM leads &amp; instrument clean funnel telemetry.</div>
                </div>
              </div>
            </div>
          </div>

          <div>
            ${renderSectionHead("08", "Adroit Audited Release Gates (Live on adroit.io)", "Proof Built Into Every Build")}
            <div class="grid-4">
              <div class="gate-card">
                <div class="gate-card-title">01 · TypeScript &amp; Tests</div>
                <p class="gate-card-body">Strict typechecks, API security unit tests &amp; accessible form verification on every PR.</p>
              </div>
              <div class="gate-card">
                <div class="gate-card-title">02 · Hardened Routes</div>
                <p class="gate-card-body">CSP, HSTS, strict origin validation, IP rate limits &amp; honeypots guard every POST endpoint.</p>
              </div>
              <div class="gate-card">
                <div class="gate-card-title">03 · WCAG 2.2 AA &amp; 320px</div>
                <p class="gate-card-body">Audited focus rings, contrast, keyboard shortcuts &amp; zero horizontal overflow on mobile.</p>
              </div>
              <div class="gate-card">
                <div class="gate-card-title">04 · CDN &amp; CRM Trace</div>
                <p class="gate-card-body">Static/ISR rendering with durable submission alerts—no separate agency shortcut.</p>
              </div>
            </div>
          </div>

          <div>
            ${renderSectionHead("09", "2-Week Digital Experience & Lead-Flow Audit", "Scope & Deliverables")}
            <div class="grid-2">
              <div class="scope-card">
                <h4>What Adroit Reviews in Two Weeks</h4>
                <ul class="scope-list">
                  <li><span class="day-tag">DAYS 1–3</span><span>Buyer journeys, homepage/service-page copy clarity, proof placement &amp; CTA friction.</span></li>
                  <li><span class="day-tag">DAYS 4–6</span><span>Core Web Vitals traces, bundle weight, Next.js/LWR rendering mode &amp; CDN cache headers.</span></li>
                  <li><span class="day-tag crimson">DAYS 7–8</span><span>WCAG 2.2 accessibility, keyboard traps, 320px reflow, CSP headers &amp; anti-bot reliability.</span></li>
                  <li><span class="day-tag">DAYS 9–10</span><span>Form failure paths, UTM persistence &amp; end-to-end Salesforce Lead/Campaign attribution.</span></li>
                </ul>
              </div>
              <div class="scope-card">
                <h4>What Your Team Owns Afterward</h4>
                <ul class="scope-list">
                  <li><span class="day-tag">OUT 01</span><span><strong>Prioritized P0–P2 Scorecard:</strong> Concrete findings ranked by pipeline and conversion impact.</span></li>
                  <li><span class="day-tag">OUT 02</span><span><strong>Updated IA &amp; Lead-Flow Spec:</strong> Clear page structure and CRM routing schema ready to build.</span></li>
                  <li><span class="day-tag crimson">OUT 03</span><span><strong>Immediate Quick-Win List:</strong> High-leverage copy, form, and metadata fixes your team can ship fast.</span></li>
                  <li><span class="day-tag">OUT 04</span><span><strong>Scoped Sprint Plan:</strong> Fixed-scope roadmap for Next.js, Experience Cloud (LWR), or both.</span></li>
                </ul>
              </div>
            </div>
          </div>

          <div class="anti-strip">
            <div class="anti-pill" style="border-color:#DCE3EE;background:#F4F6FA;">
              <div class="anti-pill-kicker" style="color:#0B1D3A;">Prep Checklist · 01</div>
              <p class="anti-pill-text"><strong>Share live URLs + top landing pages:</strong> Include marketing pages, gated forms &amp; Experience Cloud routes.</p>
            </div>
            <div class="anti-pill" style="border-color:#DCE3EE;background:#F4F6FA;">
              <div class="anti-pill-kicker" style="color:#0B1D3A;">Prep Checklist · 02</div>
              <p class="anti-pill-text"><strong>Identify CRM routing owners:</strong> Know which Salesforce Lead/Inquiry fields drive sales follow-up.</p>
            </div>
            <div class="anti-pill" style="border-color:#DCE3EE;background:#F4F6FA;">
              <div class="anti-pill-kicker" style="color:#0B1D3A;">Prep Checklist · 03</div>
              <p class="anti-pill-text"><strong>Flag compliance constraints:</strong> Share any CSP, HIPAA/SOC2, or accessibility targets ahead of sprint planning.</p>
            </div>
          </div>

          ${renderCtaBand(
            "Want us to audit your public site or Salesforce portal?",
            "Send your live URL and conversion goals or book a 45-minute working review. We bring concrete P0–P2 findings on day one.",
            "adroit.io/digital-experience",
          )}
        </div>

        ${renderFooter(title, 3, 3)}
      </div>
    </section>
  `;

  return wrapHtml(title, page1 + page2 + page3);
}

function renderPdf(browserBin, htmlString, outPdfPath) {
  const tmpHtml = path.join(
    os.tmpdir(),
    `adroit-blueprint-${path.basename(outPdfPath, ".pdf")}-${Date.now()}.html`,
  );
  fs.writeFileSync(tmpHtml, htmlString, "utf8");
  try {
    const fileUrl = `file:///${tmpHtml.replace(/\\/g, "/")}`;
    execFileSync(
      browserBin,
      [
        "--headless=new",
        "--disable-gpu",
        "--no-pdf-header-footer",
        `--print-to-pdf=${outPdfPath}`,
        fileUrl,
      ],
      { stdio: "pipe" },
    );
  } finally {
    fs.rmSync(tmpHtml, { force: true });
  }
}

function main() {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const browserBin = resolveBrowserBinary();
  const logoUri = getLogoDataUri();

  const specs = [
    {
      file: "adroit-salesforce-agentforce-readiness-checklist.pdf",
      html: buildSalesforcePdfHtml(logoUri),
    },
    {
      file: "adroit-workflow-automation-ai-guardrail-blueprint.pdf",
      html: buildOperationalPdfHtml(logoUri),
    },
    {
      file: "adroit-digital-experience-lead-flow-audit-checklist.pdf",
      html: buildDigitalPdfHtml(logoUri),
    },
  ];

  for (const spec of specs) {
    const target = path.join(OUT_DIR, spec.file);
    renderPdf(browserBin, spec.html, target);
    const stat = fs.statSync(target);
    const head = fs.readFileSync(target).subarray(0, 5).toString("utf8");
    const rawText = fs.readFileSync(target, "latin1");
    const pageMatches = rawText.match(/\/Type\s*\/Page\b(?!s)/g);
    console.log(
      `Generated ${path.relative(REPO_ROOT, target)} (${stat.size} bytes, header=${head}, pages=${pageMatches ? pageMatches.length : "?"})`,
    );
  }
}

main();
