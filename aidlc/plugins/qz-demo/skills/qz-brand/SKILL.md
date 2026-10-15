---
name: qz-brand
description: QualiZeal brand kit for UI work - logo files, colour and type tokens, and a web page starter. Use whenever you build or change a screen, page, report or document that carries the QualiZeal name.
---

# QualiZeal brand

## Assets (`assets/`)

| File | Use |
|---|---|
| `qualizeal-logo.png` | Full logo (mark + wordmark), on white or light backgrounds |
| `qualizeal-logo-white.png` | Full logo for dark or blue backgrounds |
| `qualizeal-logo-small.png` | Small wordmark for compact headers |
| `qualizeal-mark.png` | The mark alone: app icons, avatars, tight spaces |
| `favicon-32.png`, `favicon-180.png` | Browser tab and touch icons |

Rules:
- Never stretch, recolour (other than the supplied white version), rotate or add effects to the logo.
- Clear space around the logo is at least the height of the mark's arrow.
- Minimum logo width on screen: 120 px.

## Colours (`tokens/qz-brand.css`, `tokens/qz-tokens.json`)

| Token | Hex | Use |
|---|---|---|
| `--qz-blue` | `#0096FF` | Primary: links, primary buttons, active states |
| `--qz-red` | `#F53E5A` | Accent: the arrow; alerts and breach badges only, never decoration |
| `--qz-ink` | `#14213D` | Body text and headers |
| `--qz-muted` | `#5B6478` | Secondary text |
| `--qz-surface` | `#F5F8FC` | Page background |
| `--qz-card` | `#FFFFFF` | Cards and panels |
| `--qz-line` | `#DCE3EE` | Borders and dividers |
| `--qz-amber` | `#B25E00` | Warnings ("due soon") |
| `--qz-green` | `#1A7F4B` | Success |

Blue and red are sampled from the logo files. Text on `--qz-blue` must be white and at least 16 px bold to meet contrast.

## Type

System sans stack (`"Segoe UI", Inter, system-ui, -apple-system, Roboto, Arial, sans-serif`). Headings 600 weight; body 400; numbers in tables use `font-variant-numeric: tabular-nums`.

## Building a page

Start from `templates/web-starter.html`. It has the header (logo + product name), the token stylesheet, a content area and a footer. Keep the header on every screen.

Badges that carry meaning (status, SLA) always pair colour with text or an icon so they still read in greyscale.
