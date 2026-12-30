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

’n Gratis, blaaiergebaseerde raaispeletjie waarin jy 14 sekondes van ’n liedjie hoor en een van vier titels moet kies. Die bank het 58 treffers in drie pakkette:

- **Nuwe Afrikaans** (2015–2026) — 18 liedjies
- **Goue Oue** (1966–2004) — 19 liedjies
- **Country** (1961–2024) — 21 liedjies
- **Volle Trefferlys** — al 58 deurmekaar

### Speel

Geen bouproses of aanmelding nodig nie. Dien die vouer met enige statiese webbedienaar:

```bash
python3 -m http.server 8000
```

Maak dan `http://localhost:8000` oop. Speletjievoortgang en beste tellings word net plaaslik in `localStorage` gestoor.

### Hoe dit werk

- 8 rondtes per speletjie, 25 sekondes per raaiskoot
- Punte: 100 basies + tot 100 vir vinnigheid, minus 25 per leidraad (artiest of jaar)
- Reeksbonus: +15 vir elke opeenvolgende regte antwoord ná die eerste (tot +75)
- Sleutelbord: `1`–`4` kies antwoord, `Spasie` speel/wag, `Enter` volgende
- Herbeluister so dikwels jy wil en spring in die golfvorm rond

### Musiek en hoesontwerpe

Die 14-sekonde voorskoue en hoesontwerpe kom uit die openbare iTunes Search API (Suid-Afrika) en word plaaslik in `assets/audio` en `assets/covers` gehuisves. Volle liedjies word nie op die werf gehuisves nie; elke onthulling skakel na Apple Music. Alle regte op die musiek en kuns behoort aan die onderskeie kunstenaars en etikette.

Metedata en media is gegenereer met `tools/fetch-music.mjs` (sien `tools/music-meta.json`).
