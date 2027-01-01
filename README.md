# PlayGround

<!-- omgithub:readme:start -->
## 🚀 Build, play, and remix with OMGithub

**Created using [OMGithub.com](https://go.ondev.store/).**

[![OMGithub](https://img.shields.io/badge/OMGithub-Open%20project-orange?style=for-the-badge)](https://go.ondev.store/awiesteenkamp44-byte/PlayGround)
[![GitHub](https://img.shields.io/badge/GitHub-Source-181717?logo=github&style=for-the-badge)](https://github.com/awiesteenkamp44-byte/PlayGround)

- 🎮 [Open the project](https://go.ondev.store/awiesteenkamp44-byte/PlayGround).
- ✨ [Remix this project](https://go.ondev.store/awiesteenkamp44-byte/PlayGround?remix=1).
- 💻 [Explore the source](https://github.com/awiesteenkamp44-byte/PlayGround).
- 🛠️ [Check build runs](https://github.com/awiesteenkamp44-byte/PlayGround/actions).
- 🐛 [Report an issue](https://github.com/awiesteenkamp44-byte/PlayGround/issues).
- 👤 [Explore the creator's projects](https://go.ondev.store/awiesteenkamp44-byte).
- 🌍 [Create with OMGithub](https://go.ondev.store/).
<!-- omgithub:readme:end -->

## Raai die Lied — Afrikaanse musiekraaispeletjie

’n Gratis, blaaiergebaseerde raaispeletjie waarin jy 20 sekondes van ’n liedjie hoor en een van vier antwoorde moet kies. Die bank het 23 301 speelbare treffers in drie pakkette, plus ’n gemengde volle reeks:

- **Nuwe Afrikaans** (2000–2026) — 4 548 liedjies
- **Goue Oue** (1965–1999) — 469 liedjies
- **Country** (1970–2026) — 18 284 liedjies
- **Volle Trefferlys** — al 23 301 deurmekaar

Nuwe Afrikaans en Goue Oue bevat net Afrikaanse musiek: eersgenoemde dek 2000 tot vandag, laasgenoemde die goue oues van voor 2000. Country dek 1970 tot vandag.

Kies ook een van vier spelmodi: **Titel**, **Kunstenaar**, **Jaar** of **Gemeng**, waar die vraagtipe elke ronde wissel.

### Speel

Geen bouproses of aanmelding nodig nie. Dien die vouer met enige statiese webbedienaar:

```bash
python3 -m http.server 8000
```

Maak dan `http://localhost:8000` oop. Speletjievoortgang en beste tellings word net plaaslik in `localStorage` gestoor.

### Hoe dit werk

- 10 rondes per speletjie, sonder afteltydhouer
- Elke stukkie begin outomaties by 0:00 en word by 20 sekondes gekap
- Punte: 100 basies + tot 100 vir vinnigheid (binne 25 sekondes), minus 25 per leidraad (titel, kunstenaar of jaar — altyd iets wat nie die antwoord weggee nie)
- Reeksbonus: +15 vir elke opeenvolgende regte antwoord ná die eerste (tot +75)
- Sleutelbord: `1`–`4` kies antwoord, `Spasie` speel/wag, `Enter` volgende
- Herbeluister so dikwels jy wil en spring in die golfvorm rond
- “Skommel en speel weer” skommel die gekose pakket opnuut vir elke nuwe wedstryd

### Musiek en hoesontwerpe

Elke liedjie word regstreeks uit die amptelike YouTube-speler gespeel en begin by die liedjie se werklike begin (0:00); die speletjie kap die stukkie by 20 sekondes af. Volle liedjies word nie op die werf gehuisves nie; elke onthulling skakel na YouTube vir die volledige opname. ’n Internetaansluiting is dus nodig om musiek te hoor. Die 58 gekureerde liedjies se hoesontwerpe word plaaslik in `assets/covers` gehuisves (56 daarvan val binne die pakket-jaartrekke en is deel van die katalogus). Hoesontwerpe en liedjie-inligting vir die uitgebreide katalogus kom uit die openbare iTunes Search API (Suid-Afrika). Apple se 30-sekondige voorskou-uittreksels word nie vir die speletjie gebruik nie, omdat die regtehouer die beginpunt van daardie uittreksels kies en dit nie noodwendig die liedjie se begin is nie. Alle regte op die musiek en kuns behoort aan die onderskeie kunstenaars en etikette.

Metedata en media is gegenereer met `tools/discover-music.mjs` (katalogusontdekking), `tools/map-youtube.mjs` (koppel elke liedjie aan ’n amptelike YouTube-video) en `tools/fetch-music.mjs` (bou van `data.js`; sien `tools/music-meta.json`, `tools/discovered-songs.json` en `tools/youtube-map.json`).
