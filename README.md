# Unofficial Claude Wrapped

**Your year with Claude, story style.** Chats, Claude Code sessions, models, tokens, streaks, your **Claude Hero**, a roast of your prompt sins, and a **Wrapped Party** to compare with friends.

**▶ Try it: https://nevzatius.github.io/claude-wrapped/** · [Türkçe README](README.tr.md)

> Unofficial community project. Not affiliated with, endorsed by or sponsored by Anthropic.

## Privacy first
- Everything runs **in your browser**. No server, no analytics, no uploads. The page has a Content-Security-Policy with `connect-src 'none'`, so it *can't* send your data anywhere.
- No message text, file paths or chat titles ever appear on the share card or in friend codes; they contain only numbers.
- Zero dependencies. Read the code: it's ~1,500 lines of plain JavaScript.

## How to use
Open the site and add one or more sources:

| Source | How |
|---|---|
| **Claude Code** | Click *Pick folder* and choose `~/.claude/projects` (Windows: `%USERPROFILE%\.claude\projects`). The browser says "upload"; files still stay on your device. |
| **claude.ai** | Settings → Privacy → **Export data**. Drop the zip from the email. |
| **Terminal** | `node scan/scan.mjs` → drop the generated `wrapped-code.json`. Add `--anon` to replace project names. |

> ⚠️ Claude Code deletes local sessions older than ~30 days by default. To keep a full year next time, set `"cleanupPeriodDays": 365` in `~/.claude/settings.json`.

## What you get
1. Totals: chats, messages, hours together
2. claude.ai vs Claude Code split
3. Model quiz + model race
4. Token mountain (in Harry Potter series), ghosted chats
5. Projects, peak hour, streak, busiest day, month by month, comeback month
6. Toolbox and sub-agents
7. **Prompt sins**: "make no mistakes" prayers, CAPS shouting, the "still not working" loop, bribes, "ultrathink", politeness and how many times Claude said "You're absolutely right!"
8. **Your Claude Hero**, e.g. The Night Architect, The Terminal Mage, The Endless Talker, The Spark Hunter, The Marathoner, The Conductor, The Model Collector, The Frugal Sage, The Explorer, The Weekend Warrior
9. A 1080×1920 share card
10. Background music and sound effects (swipe, buttons, quiz, hero reveal), with a mute button
11. **Wrapped Party**: send your invite link, paste up to 9 friends' codes, get awards and a leaderboard

## Sound
The music loop and all sound effects in `assets/audio/` were generated with AI (ElevenLabs). Prompts and models are listed in [assets/audio/CREDITS.md](assets/audio/CREDITS.md). Audio starts only after you press *Show my Wrapped*; the 🔊 button mutes it and the choice is remembered.

## Develop
```bash
python -m http.server 5188   # or any static server
node --test test/*.test.js
node scan/scan.mjs --year 2026
```
Add a language: copy the `en` block in `src/i18n.js`, translate the values, add a button in `index.html`.
Add a hero: add a scorer in `src/core/heroes.js`, strings in `src/i18n.js`, a badge in `src/badges.js`, and a test in `test/core.test.js`.

## Known limits
- The claude.ai export format isn't documented; model names and token counts may be missing from it, so its tokens are estimated (characters ÷ 4).
- Roast detection is simple phrase matching in Turkish and English. It will miss some sins and occasionally invent one.

MIT License.
