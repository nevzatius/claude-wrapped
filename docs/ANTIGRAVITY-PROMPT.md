# Antigravity tasarım görevi

**Model:** Gemini 3 Pro · **Düşünme seviyesi:** High
Antigravity'de `D:\claude-wrapped` klasörünü aç ve aşağıdaki metni yapıştır.

---

You are redesigning the visual layer of "Unofficial Claude Wrapped", a static, zero-dependency web app (plain HTML/CSS/JS, no framework, no build step). The data logic is finished and tested; do not change it.

**Files you may edit:** `styles.css`, `src/badges.js` (SVG hero badges), the HTML template strings inside `src/cards.js` (keep every `${...}` expression, `data-count`, `data-act`, `data-opt`, class names used by JS: `card`, `inner`, `active`, `enter`, `quiz`, `quiz-out`, `share-preview`), and `src/share.js` (canvas share card, 1080×1920).
**Do not touch:** `src/core/*`, `src/load.js`, `src/app.js` logic, `test/*`, the CSP meta tag in `index.html`.

**Hard rules**
- No external requests: no Google Fonts CDN, no images from the web. If you want a font, add a free OFL font file under `fonts/` and load it with `@font-face`.
- Do not use Anthropic's or Claude's logo, the official Claude font, or their exact brand colors. This is an unofficial fan project.
- Keep it accessible: text contrast ≥ 4.5:1, `prefers-reduced-motion` respected, tap targets ≥ 44px.
- Mobile first: cards are 9:16 and must fit 375×667 without scrolling.

**Direction**
Warm, editorial and playful. Take inspiration from Spotify Wrapped 2025's bold type and color blocks and YouTube Recap's cards, but do not copy them. Big numbers, confident typography, CSS-only motion (count-ups already exist in JS).

**Deliverables**
1. A palette: base ink + paper + 6 card themes (`theme-ink/coral/mint/violet/sun/hot`) + one accent per hero (10 heroes: night, terminal, endless, spark, marathon, conductor, collector, frugal, explorer, weekend; current colors live in `src/core/heroes.js`, suggest new ones in `docs/DESIGN.md` and I will apply them).
2. Typography scale and card layouts for all 14 card ids: intro, totals, split, quiz, models, tokens, projects, clock, streak, months, tools, roast, hero, final.
3. Better SVG badges for the 10 heroes (140×140 viewBox, single color via `currentColor`).
4. Card transition animations (CSS only).
5. A redesigned share card in `src/share.js`.
6. `docs/DESIGN.md` describing the system.

When done, list the files you changed. Test by running `python -m http.server 5188` in the folder and opening http://localhost:5188.
