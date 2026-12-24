# Ateka EET 2.0 Checker

Static VI/CZ questionnaire for EET 2.0 (zákon č. 180/2026 Sb.). No backend, no personal data.

## Run

    npm install
    npm run dev        # local development
    npm run verify     # typecheck, unit tests, build, browser checks

The browser checks need Chromium for Playwright once: `npx playwright install chromium`.

## Before publishing

Edit `src/config/ateka-config.json`:

| Line | Field | Format |
|---|---|---|
| 4 | `zaloUrl` | `https://zalo.me/420XXXXXXXXX` |
| 5 | `whatsappPhone` | digits with country code, `420XXXXXXXXX` |
| 6 | `contactPhone` | digits with country code |
| 7 | `setupFeeCzk` | number, or `null` to show "ask us" |
| 8 | `publicUrl` | the live address, used in shared text (optional) |

## Deploy

The live copy is `public/eet/` in the Góc Việt Séc site folder: run `npm run build:site`, then from `eet-src/` run `rm -rf ../public/eet && cp -R dist-site ../public/eet`.
Do not deploy `dist/` to that Netlify site on its own; it would replace the whole site.

## Legal sources (checked 2026-12-21)

- https://eet.gov.cz/cs/eet-off/co-je-rezim-eet-off
- https://eet.gov.cz/cs/eet-off/jak-a-kdy-se-prihlasit-k-rezimu-eet-off
- https://eet.gov.cz/cs/zacinam-s-eet/webova-aplikace-moje-eet
- https://eet.gov.cz/cs/zacinam-s-eet/jak-zacit-evidovat

The 9 661 Kč band-I advance for 2027 was confirmed by the owner with Finanční správa on 2026-12-03.
Rules and figures live in `src/domain/eetRules.ts`; texts in `src/i18n.ts`.
