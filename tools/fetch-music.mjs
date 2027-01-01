#!/usr/bin/env node
/**
 * Bou die musiekdatabasis vir Raai die Lied.
 *
 * Die script soek elke liedjie in die iTunes Search API (ZA-winkel), kies die
 * beste ooreenkoms, laai die 30-sekondige voorskou en hoesontwerp af, en
 * sny die voorskou met ffmpeg na 'n 20-sekondige MP3-stukkie.
 *
 * Gebruik:
 *   node tools/fetch-music.mjs            # alles wat kortkom
 *   node tools/fetch-music.mjs --refresh  # alles weer afhaal
 *
 * ffmpeg word uit FFMPEG_PATH of die plaaslike ffmpeg-static-pakket gehaal.
 */
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const AUDIO_DIR = join(ROOT, 'assets', 'audio')
const COVER_DIR = join(ROOT, 'assets', 'covers')
const META_FILE = join(ROOT, 'tools', 'music-meta.json')
const DISCOVERED_FILE = join(ROOT, 'tools', 'discovered-songs.json')
const YOUTUBE_MAP_FILE = join(ROOT, 'tools', 'youtube-map.json')
const DATA_FILE = join(ROOT, 'data.js')
const REFRESH = process.argv.includes('--refresh')
const CLIP_SECONDS = 20
// Let op: SOURCE_START is die begin van die iTunes-voorskou, nie noodwendig
// die begin van die oorspronklike liedjie nie. Apple se 30-sekondige voorskou
// is 'n uittreksel waarvan die regtehouer die beginpunt kies.
const SOURCE_START = 0.0
// AI-gegenereerde of AI-versterkte aktiwiteite word nie in die katalogus toegelaat nie.
const AI_ARTIST = /\b(?:Jakkals Vibes|Blixim Straat|DJ Varkhond|Kaalkeiser|SonaVow Studios|AIfrikaans)\b/i
const isAiArtist = artist => AI_ARTIST.test(String(artist || ''))

const FFMPEG = process.env.FFMPEG_PATH
  || ['/tmp/opencode/ff/node_modules/ffmpeg-static/ffmpeg', '/tmp/opencode/ffm/ffm/node_modules/ffmpeg-static/ffmpeg', '/tmp/opencode/ffm/node_modules/ffmpeg-static/ffmpeg']
    .find(path => existsSync(path))

if (!FFMPEG) {
  console.error('Geen ffmpeg gevind nie. Stel FFMPEG_PATH in of installeer ffmpeg-static.')
  process.exit(1)
}

export const CATEGORIES = {
  nuut: {
    label: 'Nuwe Afrikaans',
    short: 'Nuut',
    range: '2000–2027',
    blurb: 'Afrikaanse klanke van 2000 tot vandag: van die 2000’s tot vandag se nuutste treffers.',
  },
  oud: {
    label: 'Goue Oue',
    short: 'Oud',
    range: '1965–1999',
    blurb: 'Afrikaanse goue oues van voor 2000 — van Anton Goosen tot Bles Bridges.',
  },
  country: {
    label: 'Country',
    short: 'Country',
    range: '1970–2027',
    blurb: 'Country-treffers van 1970 tot vandag: van Nashville se legendes tot nuwe stemme.',
  },
}

/** @type {Array<{id:string,cat:'nuut'|'oud'|'country',title:string,artist:string,year:number,album:string,query:string,titleMatch?:string,artistMatch?:string[],fact:string}>} */
export const SONGS = [
  // ───────────────────────── NUWE AFRIKAANS ─────────────────────────
  { id: 'tien-jaar', cat: 'nuut', title: 'Tien Jaar', artist: 'Spoegwolf', year: 2024, album: 'Berge', query: 'Spoegwolf Tien Jaar', fact: 'Spoegwolf se 2024-snit van die album Berge.' },
  { id: 'die-reenmasjien', cat: 'nuut', title: 'Die Reënmasjien', artist: 'Spoegwolf', year: 2026, album: 'Kleiner', query: 'Spoegwolf Die Reënmasjien', fact: '’n Splinternuwe 2026-enkel van Spoegwolf, van die album Kleiner.' },
  { id: 'nie-more-nie-nou', cat: 'nuut', title: 'NIE MÔRE NIE NOU', artist: 'Die Heuwels Fantasties', year: 2025, album: 'NIE MÔRE NIE NOU', query: 'Die Heuwels Fantasties NIE MÔRE NIE NOU', fact: 'Die Heuwels Fantasties se 2025-enkel met ’n dringende boodskap: nie môre nie, nou.' },
  { id: 'toe-vind-ek-jou', cat: 'nuut', title: 'Toe Vind Ek Jou', artist: 'Francois van Coke & Karen Zoid', year: 2015, album: 'Francois Van Coke', query: 'Francois van Coke Toe Vind Ek Jou Karen Zoid', titleMatch: 'toe vind ek jou', artistMatch: ['francois van coke'], fact: 'Francois van Coke en Karen Zoid se duet uit 2015, van sy selfgetitelde solo-album.' },
  { id: 'dagdrome-in-suburbia', cat: 'nuut', title: 'Dagdrome in Suburbia', artist: 'Francois van Coke & Spoegwolf', year: 2019, album: 'Dagdrome in Suburbia', query: 'Francois van Coke Dagdrome in Suburbia Spoegwolf', artistMatch: ['francois van coke'], fact: 'Francois van Coke kry geselskap van Spoegwolf op hierdie 2019-titelsnit.' },
  { id: 'kyk', cat: 'nuut', title: 'Kyk', artist: 'Brendan Peyper', year: 2025, album: 'Kyk', query: 'Brendan Peyper Kyk', fact: 'Brendan Peyper se 2025-enkel “Kyk”.' },
  { id: 'wens-jy-was-bier', cat: 'nuut', title: 'Wens Jy Was Bier', artist: 'Brendan Peyper', year: 2026, album: 'Nostalgie', query: 'Brendan Peyper Wens Jy Was Bier', fact: 'Brendan Peyper se 2026-snit van die album Nostalgie.' },
  { id: 'tina-tequila', cat: 'nuut', title: 'Tina Tequila', artist: 'Snotkop', year: 2025, album: 'Tina Tequila', query: 'Snotkop Tina Tequila', fact: 'Snotkop se 2025-enkel “Tina Tequila”.' },
  { id: 'bokke', cat: 'nuut', title: 'Bokke', artist: 'Loufi', year: 2023, album: 'Bokke', query: 'Loufi Bokke', fact: 'Die Afrikaanse rapper Loufi se 2023-enkel “Bokke”.' },
  { id: 'hey-sonneblom', cat: 'nuut', title: 'Hey Sonneblom', artist: 'Droomsindroom', year: 2022, album: 'Hey Sonneblom', query: 'Droomsindroom Hey Sonneblom', fact: 'Droomsindroom se sonnige 2022-enkel “Hey Sonneblom”.' },
  { id: 'dans-alleen', cat: 'nuut', title: 'Dans Alleen', artist: 'Droomsindroom', year: 2023, album: 'Dans Alleen', query: 'Droomsindroom Dans Alleen', fact: 'Droomsindroom se 2023-enkel “Dans Alleen”.' },
  { id: 'vuur-op-die-water', cat: 'nuut', title: 'Vuur Op Die Water', artist: 'Elandré', year: 2019, album: 'Boomhuis', query: 'Elandré Vuur Op Die Water', fact: 'Elandré se 2019-treffer van die album Boomhuis.' },
  { id: 'jona', cat: 'nuut', title: 'Jona (Live Acoustic)', artist: 'Bernice West', year: 2025, album: 'Klankgolwe', query: 'Bernice West Jona Live Acoustic 2025', titleMatch: 'jona', fact: 'Bernice West se treffer “Jona” in ’n intieme akoestiese weergawe uit 2025.' },
  { id: 'rock-daai-lyfie-2025', cat: 'nuut', title: 'Rock Daai Lyfie 2025', artist: 'Nicholis Louw', year: 2025, album: 'Rock Daai Lyfie 2025', query: 'Nicholis Louw Rock Daai Lyfie 2025', fact: 'Twintig jaar ná die oorspronklike treffer het Nicholis Louw “Rock Daai Lyfie” in 2025 nuut opgeneem.' },
  { id: 'leeuloop-2024', cat: 'nuut', title: 'Leeuloop 2024', artist: 'Robbie Wessels', year: 2024, album: 'Leeuloop 2024', query: 'Robbie Wessels Leeuloop 2024', fact: 'Robbie Wessels het sy gewilde “Leeuloop” in 2024 nuut uitgegee.' },
  { id: 'die-mooi-in-jou', cat: 'nuut', title: 'Die Mooi In Jou', artist: 'Demi Lee Moore', year: 2025, album: 'Klein Dingetjies', query: 'Demi Lee Moore Die Mooi In Jou', fact: 'Demi Lee Moore se 2025-snit van die album Klein Dingetjies.' },
  { id: 'nonna', cat: 'nuut', title: 'Nonna', artist: 'Appel', year: 2019, album: 'Patriot', query: 'Appel Nonna', fact: 'Appel se 2019-enkel van die album Patriot.' },
  { id: 'kaalvoetkind', cat: 'nuut', title: 'Kaalvoetkind', artist: 'Juanita du Plessis, Franja Du Plessis & Ruan Josh', year: 2015, album: 'Kaalvoetkinners', query: 'Juanita du Plessis Kaalvoetkind', artistMatch: ['juanita du plessis'], fact: 'Juanita du Plessis span saam met Franja en Ruan Josh op hierdie familietreffer uit 2015.' },
  { id: 'sonvanger', cat: 'nuut', title: 'Sonvanger', artist: 'Valiant Swart', year: 2002, album: 'Maanhare', query: 'Valiant Swart Sonvanger', fact: 'Valiant Swart se 2002-treffer van die album Maanhare.' },
  { id: 'soos-bloed', cat: 'nuut', title: 'Soos Bloed', artist: 'Theuns Jordaan', year: 2004, album: 'Tjailatyd', query: 'Theuns Jordaan Soos Bloed', fact: 'Theuns Jordaan se 2004-treffer van die album Tjailatyd.' },

  // ─────────────────────────── GOUe OUE ─────────────────────────────
  { id: 'blommetjie-gedenk-aan-my', cat: 'oud', title: 'Blommetjie Gedenk Aan My', artist: 'Anton Goosen', year: 1979, album: 'Boy Van Die Suburbs', query: 'Anton Goosen Blommetjie Gedenk Aan My', fact: 'Anton Goosen se klassieke snit van sy 1979-album Boy van die Suburbs.' },
  { id: 'kruidjie-roer-my-nie', cat: 'oud', title: 'Kruidjie-Roer-My-Nie', artist: 'Anton Goosen', year: 1979, album: 'Boy Van Die Suburbs', query: 'Anton Goosen Kruidjie Roer My Nie', fact: 'Nog ’n 1979-snit van Anton Goosen se album Boy van die Suburbs; die titel verwys na die skaam plant wat toegaan as jy hom aanraak.' },
  { id: 'harlekyn', cat: 'oud', title: 'Harlekyn', artist: 'Sonja Herholdt', year: 1979, album: 'Harlekyn', query: 'Sonja Herholdt Harlekyn', fact: 'Sonja Herholdt se 1979-treffer van haar gelyknamige album.' },
  { id: 'stille-waters', cat: 'oud', title: 'Stille Waters', artist: 'Laurika Rauch', year: 1992, album: 'Die Gang', query: 'Laurika Rauch Stille Waters', fact: 'Laurika Rauch se 1992-treffer van die album Die Gang.' },
  { id: 'papa', cat: 'oud', title: 'Papa', artist: 'Stef Bos', year: 1990, album: 'Is Dit Nu Later', query: 'Stef Bos Papa', fact: 'Stef Bos se 1990-liedjie uit die album Is Dit Nu Later.' },
  { id: 'hillbrow', cat: 'oud', title: 'Hillbrow', artist: 'Johannes Kerkorrel', year: 1985, album: 'Hoe Ek Voel', query: 'Johannes Kerkorrel Hillbrow', fact: 'Johannes Kerkorrel se 1985-snit oor die Johannesburgse woonbuurt Hillbrow, van die album Hoe Ek Voel.' },
  { id: 'sprokie-vir-n-stadskind', cat: 'oud', title: "Sprokie Vir 'n Stadskind", artist: 'Koos Du Plessis', year: 1979, album: "Skadu's Teen Die Muur", query: "Koos du Plessis Sprokie vir 'n Stadskind", fact: 'Koos du Plessis se 1979-snit van die album Skadu’s Teen die Muur.' },
  { id: 'skimme', cat: 'oud', title: 'Skimme', artist: 'Koos Du Plessis', year: 1992, album: 'Herbergier', query: 'Koos du Plessis Skimme', fact: 'Koos du Plessis se 1992-snit van die album Herbergier.' },
  { id: 'liefling', cat: 'oud', title: 'Liefling', artist: 'Gé Korsten', year: 1972, album: 'Liefling', query: 'Ge Korsten Liefling', artistMatch: ['ge korsten'], fact: 'Gé Korsten se 1972-treffer van die gelyknamige album.' },
  { id: 'hak-hom-blokkies', cat: 'oud', title: 'Hak Hom Blokkies (Live)', artist: 'David Kramer', year: 1983, album: 'Jis Jis Jis', query: 'David Kramer Hak Hom Blokkies Live', titleMatch: 'hak hom blokkies', fact: 'David Kramer se geliefde Blokkies Joubert-liedjie, opgeneem op die 1983-live-album Jis Jis Jis.' },
  { id: 'stuur-groete-aan-mannetjies-roux', cat: 'oud', title: 'Stuur Groete Aan Mannetjies Roux', artist: 'Laurika Rauch', year: 1990, album: 'Stuur Groete Aan Mannetjies Roux', query: 'Laurika Rauch Stuur Groete Aan Mannetjies Roux', fact: 'Laurika Rauch se 1990-opname van hierdie geliefde Afrikaanse lied.' },
  { id: 'dink-jy-darem-nog-aan-my', cat: 'oud', title: 'Dink Jy Darem Nog Aan My?', artist: 'Groep Twee', year: 1972, album: 'Die Lewenslied Van', query: 'Groep Twee Dink Jy Darem Nog Aan My', fact: 'Groep Twee se 1972-treffer van die album Die Lewenslied Van.' },
  { id: 'kinders-van-die-wind', cat: 'oud', title: 'Kinders Van Die Wind', artist: 'Koos Du Plessis', year: 1979, album: "Skadu's Teen Die Muur", query: 'Koos du Plessis Kinders Van Die Wind', fact: 'Koos du Plessis se 1979-liedjie van die album Skadu’s Teen die Muur.' },
  { id: 'die-ou-kraal-liedjie', cat: 'oud', title: 'Die Ou Kraal Liedjie', artist: 'Min Shaw', year: 1966, album: "'n Nooi Soos Min", query: 'Min Shaw Die Ou Kraal Liedjie', fact: 'Min Shaw se 1966-opname van die tradisionele Afrikaanse volksliedjie.' },
  { id: 'my-sarie-marais', cat: 'oud', title: 'My Sarie Marais', artist: 'Lucas Maree', year: 1999, album: 'Blouberg', query: 'Lucas Maree My Sarie Marais', fact: 'Lucas Maree se 1999-weergawe van die tradisionele volksliedjie oor Sarie Marais.' },
  { id: 'vier-woorde', cat: 'oud', title: 'Vier Woorde', artist: 'Bles Bridges', year: 1994, album: 'Bles Se Grootste Treffers', query: 'Bles Bridges Vier Woorde', fact: 'Bles Bridges se treffer, soos opgeneem op sy 1994-versamelalbum Bles se Grootste Treffers.' },
  { id: 'victoriabaai', cat: 'oud', title: 'Victoriabaai', artist: 'Lucas Maree', year: 1996, album: 'Kiekies', query: 'Lucas Maree Victoriabaai', fact: 'Lucas Maree se 1996-snit van die album Kiekies.' },

  // ──────────────────────────── COUNTRY ─────────────────────────────
  { id: 'take-me-home-country-roads', cat: 'country', title: 'Take Me Home, Country Roads', artist: 'John Denver', year: 1971, album: 'Poems, Prayers & Promises', query: 'John Denver Take Me Home Country Roads', fact: 'John Denver se 1971-ode aan die Amerikaanse staat Wes-Virginië.' },
  { id: 'jolene', cat: 'country', title: 'Jolene', artist: 'Dolly Parton', year: 1973, album: 'Jolene', query: 'Dolly Parton Jolene', fact: 'Dolly Parton se 1973-treffer oor ’n vrou wat smeek dat ’n ander vrou nie haar man wegneem nie.' },
  { id: 'ring-of-fire', cat: 'country', title: 'Ring of Fire', artist: 'Johnny Cash', year: 1963, album: 'Ring Of Fire: The Best Of Johnny Cash', query: 'Johnny Cash Ring of Fire', fact: 'Johnny Cash se 1963-treffer; die liedjie is deur June Carter en Merle Kilgore geskryf.' },
  { id: 'on-the-road-again', cat: 'country', title: 'On the Road Again', artist: 'Willie Nelson', year: 1980, album: 'Forrest Gump', query: 'Willie Nelson On the Road Again', fact: 'Willie Nelson se 1980-liedjie oor die lewe op toer; dit kom uit die rolprent Honeysuckle Rose.' },
  { id: 'the-gambler', cat: 'country', title: 'The Gambler', artist: 'Kenny Rogers', year: 1978, album: 'The Best of Kenny Rogers', query: 'Kenny Rogers The Gambler', fact: 'Kenny Rogers se 1978-treffer oor ’n kaartspeler wat lewenswysheid deel.' },
  { id: 'crazy', cat: 'country', title: 'Crazy', artist: 'Patsy Cline', year: 1961, album: "Patsy Cline's Greatest Hits", query: 'Patsy Cline Crazy', fact: 'Patsy Cline se 1961-treffer, geskryf deur ’n jong Willie Nelson.' },
  { id: 'man-i-feel-like-a-woman', cat: 'country', title: 'Man! I Feel Like a Woman!', artist: 'Shania Twain', year: 1997, album: 'Come On Over', query: 'Shania Twain Man I Feel Like a Woman', fact: 'Shania Twain se 1997-vreugdeskreet van die album Come On Over.' },
  { id: 'before-he-cheats', cat: 'country', title: 'Before He Cheats', artist: 'Carrie Underwood', year: 2005, album: 'Some Hearts', query: 'Carrie Underwood Before He Cheats', fact: 'Carrie Underwood se 2005-treffer oor wraak op ’n ontroue kêrel.' },
  { id: 'tennessee-whiskey', cat: 'country', title: 'Tennessee Whiskey', artist: 'Chris Stapleton', year: 2015, album: 'Traveller', query: 'Chris Stapleton Tennessee Whiskey', fact: 'Chris Stapleton se 2015-weergawe van die liedjie het sy deurbraak verseël.' },
  { id: 'cruise', cat: 'country', title: 'Cruise', artist: 'Florida Georgia Line', year: 2012, album: "Here's to the Good Times", query: 'Florida Georgia Line Cruise', fact: 'Florida Georgia Line se 2012-debuut-enkel; een van die grootste bro-country-treffers.' },
  { id: 'wagon-wheel', cat: 'country', title: 'Wagon Wheel', artist: 'Darius Rucker', year: 2013, album: 'True Believers', query: 'Darius Rucker Wagon Wheel', fact: 'Darius Rucker se 2013-weergawe van die liedjie wat deur Bob Dylan begin en deur Old Crow Medicine Show voltooi is.' },
  { id: 'fast-car', cat: 'country', title: 'Fast Car', artist: 'Luke Combs', year: 2023, album: "Gettin' Old", query: 'Luke Combs Fast Car', fact: 'Luke Combs se 2023-weergawe van Tracy Chapman se 1988-treffer.' },
  { id: 'last-night', cat: 'country', title: 'Last Night', artist: 'Morgan Wallen', year: 2023, album: 'One Thing At A Time', query: 'Morgan Wallen Last Night', fact: 'Morgan Wallen se 2023-treffer van die album One Thing at a Time.' },
  { id: 'a-bar-song-tipsy', cat: 'country', title: 'A Bar Song (Tipsy)', artist: 'Shaboozey', year: 2024, album: "Where I've Been, Isn't Where I'm Going", query: 'Shaboozey A Bar Song Tipsy', fact: 'Shaboozey se 2024-treffer; die melodie leun op J-Kwon se “Tipsy”.' },
  { id: 'i-had-some-help', cat: 'country', title: 'I Had Some Help', artist: 'Post Malone & Morgan Wallen', year: 2024, album: 'F-1 Trillion', query: 'Post Malone I Had Some Help Morgan Wallen', artistMatch: ['post malone'], fact: 'Post Malone se 2024-countrydebuut-enkel met Morgan Wallen.' },
  { id: 'texas-hold-em', cat: 'country', title: "TEXAS HOLD 'EM", artist: 'Beyoncé', year: 2024, album: 'COWBOY CARTER', query: 'Beyonce Texas Hold Em', artistMatch: ['beyonce'], fact: 'Beyoncé se 2024-countrytreffer van die album COWBOY CARTER.' },
  { id: 'something-in-the-orange', cat: 'country', title: 'Something in the Orange', artist: 'Zach Bryan', year: 2022, album: 'American Heartbreak', query: 'Zach Bryan Something in the Orange', fact: 'Zach Bryan se 2022-treffer van sy album American Heartbreak.' },
  { id: 'amanda', cat: 'country', title: 'Amanda', artist: 'Steve Hofmeyr & Demi Lee Moore', year: 2018, album: 'Country', query: 'Steve Hofmeyr Demi Lee Moore Amanda', fact: 'Steve Hofmeyr en Demi Lee Moore se 2018-duet van die album Country.' },
  { id: 'white-horse', cat: 'country', title: 'White Horse', artist: 'Chris Stapleton', year: 2023, album: 'Higher', query: 'Chris Stapleton White Horse', fact: 'Chris Stapleton se 2023-snit van die album Higher.' },
  { id: 'i-remember-everything', cat: 'country', title: 'I Remember Everything', artist: 'Zach Bryan & Kacey Musgraves', year: 2023, album: 'Zach Bryan', query: 'Zach Bryan Kacey Musgraves I Remember Everything', artistMatch: ['zach bryan'], fact: 'Zach Bryan en Kacey Musgraves se 2023-duet; dit het boaan die Amerikaanse Billboard Hot 100 gestaan.' },
  { id: 'whiskey-to-my-soul', cat: 'country', title: 'Whiskey to My Soul', artist: 'Roan Ash', year: 2018, album: 'Whiskey to My Soul', query: 'Roan Ash Whiskey to My Soul', fact: 'Roan Ash se 2018-titelsnit van sy album Whiskey to My Soul.' },
]

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms))
const norm = value => String(value || '')
  .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  .replace(/&/g, ' and ')
  .replace(/[’‘`´]/g, "'")
  .toLowerCase()
  .replace(/[^a-z0-9]+/g, ' ')
  .trim()

function cleanTitle(value) {
  return norm(value)
    .replace(/\b(feat|ft|with)\b.*$/, '')
    .replace(/\b(live|acoustic|remix|remastered|version|weergawe|single)\b/g, ' ')
    .replace(/\s+/g, ' ').trim()
}

function scoreCandidate(song, item) {
  const wantedTitle = norm(song.titleMatch || song.title)
  const gotTitle = cleanTitle(item.trackName)
  const rawTitle = norm(item.trackName)
  let titleScore = 0
  if (rawTitle === norm(song.title)) titleScore = 60
  else if (gotTitle === wantedTitle) titleScore = 52
  else if (rawTitle.startsWith(wantedTitle) || gotTitle.startsWith(wantedTitle)) titleScore = 42
  else if (rawTitle.includes(wantedTitle)) titleScore = 28
  else return -1

  const wantedArtist = norm(song.artist)
  const gotArtist = norm(item.artistName)
  const tokens = (song.artistMatch || [song.artist]).map(norm)
  let artistScore = 0
  for (const token of tokens) {
    if (gotArtist === token) artistScore += 35
    else if (gotArtist.includes(token)) artistScore += 26
    else return -1
  }
  if (wantedArtist === gotArtist) artistScore += 8

  const album = norm(song.album)
  const gotAlbum = norm(item.collectionName)
  let albumScore = 0
  if (album && gotAlbum === album) albumScore = 30
  else if (album && (gotAlbum.includes(album) || album.includes(gotAlbum))) albumScore = 20
  else if (album && album.split(' ').filter(w => w.length > 3).every(w => gotAlbum.includes(w))) albumScore = 14

  const gotYear = Number(String(item.releaseDate || '').slice(0, 4))
  const yearDiff = Math.abs(gotYear - song.year)
  const yearScore = yearDiff === 0 ? 22 : yearDiff <= 1 ? 14 : yearDiff <= 3 ? 5 : -Math.min(yearDiff, 12)

  const cleanBonus = /\b(live|acoustic|remix|remaster|version|weergawe|instrumental|tribute|karaoke|cover)\b/i.test(item.trackName) && !/\b(live|acoustic|remix|version|weergawe)\b/i.test(song.title + ' ' + (song.titleMatch || '')) ? -18 : 0

  return titleScore + artistScore + albumScore + yearScore + cleanBonus
}

async function search(song) {
  let lastError
  for (let attempt = 0; attempt < 6; attempt++) {
    try {
      const url = `https://itunes.apple.com/search?term=${encodeURIComponent(song.query)}&entity=song&limit=12&country=ZA`
      const response = await fetch(url, { signal: AbortSignal.timeout(20000), headers: { 'user-agent': 'RaaiDieLied/1.0 (static music quiz)' } })
      const text = await response.text()
      if (response.status === 429 || response.status === 403 || /rate limit/i.test(text.slice(0, 80))) throw new Error(`iTunes het die versoeke beperk (HTTP ${response.status})`)
      if (!response.ok) throw new Error(`iTunes HTTP ${response.status}`)
      const data = JSON.parse(text)
      const ranked = (data.results || [])
        .filter(item => item.previewUrl && item.artworkUrl100)
        .map(item => ({ item, score: scoreCandidate(song, item) }))
        .filter(entry => entry.score >= 60)
        .sort((a, b) => b.score - a.score)
      if (!ranked.length) throw new Error(`Geen goeie ooreenkoms vir “${song.query}” nie`)
      return ranked[0].item
    } catch (error) {
      lastError = error
      const wait = 8000 * (attempt + 1)
      console.warn(`  ↻ probeer weer oor ${wait / 1000}s (${error.message})`)
      await sleep(wait)
    }
  }
  throw lastError
}

async function download(url, target) {
  for (let attempt = 0; attempt < 4; attempt++) {
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(45000), headers: { 'user-agent': 'RaaiDieLied/1.0' } })
      if (!response.ok) throw new Error(`HTTP ${response.status}`)
      const buffer = Buffer.from(await response.arrayBuffer())
      if (buffer.length < 500) throw new Error('Lêer is te klein')
      writeFileSync(target, buffer)
      return buffer.length
    } catch (error) {
      if (attempt === 3) throw error
      await sleep(2000 * (attempt + 1))
    }
  }
}

async function mapLimit(items, limit, worker) {
  let cursor = 0
  const runners = Array.from({ length: limit }, async () => {
    while (cursor < items.length) {
      const index = cursor++
      await worker(items[index], index)
    }
  })
  await Promise.all(runners)
}

/* ────────────────────────── taal- en jaarfilters ────────────────────────── */
// Die Afrikaanse pakke bevat net Afrikaans. iTunes se "Afrikaans"-genre is die
// sterkste sein; liedjies in ander genres word net bygevoeg as hul titel
// duidelik Afrikaans is en die kunstenaar ook Afrikaanse treffers het.
const LANG_TOKEN = /[a-zà-öø-ÿ]+(?:'[a-z]+)?/g

const AF_CORE = new Set(`
ek jy jou julle ons hy sy haar hom hulle u nie geen niks iemand niemand iets alles wat wie hoe waar wanneer hoekom want maar tot nog altyd nooit weer nou hier daar dan toe baie meer min eers klaar saam alleen
het gehad sal sou kon moes mag mog wil wou doen maak gaan kom bly staan sit lê loop ry vlieg val styg voel dink weet sien hoor kyk praat sê vra gee neem kry bring hou los laat help soek vind verloor wen leef sterf belowe vergeet onthou wag begin eindig dans sing speel huil lag glimlag soen vat druk probeer verstaan vergewe besef glo hoop wens verlang ontmoet verlaat besoek ontdek verken verander herinner
liefde hart harte siel lewe dood droom drome nag nagte oggend aand aande maan ster sterre hemel aarde oseaan rivier riviere berg berge veld wêreld mense kinders meisie meisies seun seuns vrou vroue vriende vriendin familie huis tuiste paale dorp stad lied liedjie liedjies musiek klank stem woord woorde verhaal storie tyd jare gister vandag reën wind vuur water blom blomme roos rose rooi blou groen geel wit swart goud silwer mooi lelik groot klein hoog laag lank kort sag hard sterk swak kwaad hartseer gelukkig vry jonk oud nuut waar vals reg verkeerd lekker moeg wakker vol leeg oop donker koud warm soet suur bitter
hierdie daardie dié elke alle paar stuk keer plek manier ding dinge pragtig wonderlik verskriklik vreeslik
dis dit hierheen daarheen waarheen waarvandaan nêrens êrens iewers oral nergens
myne joune syne se
slapende honde hande voete oë oog kop lyf bloed trane
mis engel been naar waarom probeer kitaar keurspel hoender oom tannie bokke teen
`.split(/\s+/).filter(Boolean))
for (const word of ['wêreld', 'reën', 'lê', 'sê', 'dié', 'nêrens', 'êrens', 'knieë']) AF_CORE.add(word.normalize('NFD').replace(/[\u0300-\u036f]/g, ''))

const AF_WEAK = new Set(`
die van en te by in op uit oor onder tussen voor na met sonder vir as of al so my is was word wees net mens man vrou kind lied son dag nag jaar tyd land hand sand water wind warm blind wild wereld winter lente been god
`.split(/\s+/).filter(Boolean))

const EN_STRICT = new Set(`
a an the and of to for with without you your yours yourself me i we our ours us they them their theirs his him her hers she this that these those what who whom whose where when why how are were be been being am have has had do does did will would shall should can could may might must not no don't can't won't isn't aren't wasn't weren't it's i'm i'll i'd you're we're they're you'll we'll
all every some any just like then than too very good bad beautiful love heart baby tonight forever again away home down out off over under through into from at on about hold feel know think need give take make come go stay wait believe remember forget miss walk run fly fall rise shine cry dance sing play song songs world life time night day sun moon stars sky heaven earth sea river mountain field town city road street story hero angel devil friend friends family house lonely alone lost found free young old new true real sweet strong weak one two three four five six seven eight nine ten never always maybe sorry please thank hello goodbye goodnight morning summer autumn christmas jesus lord hallelujah amen holy praise glory faith hope grace soul music sound voice words years hurt high calling worth firmament something breathing footsteps dark light working lights name call belong lay beside turn back rest tougher mocking bird flower scotland dreams dream used thinking starter tiny move wicked amazed kiss last first better fire burning bridge troubles waters somebody someone everything nothing anywhere somewhere gonna wanna kinda prove wrong because girl boy dear loving each other journey power redemption lose lie moves ballad green state nation mate humble dating government way summertime
`.split(/\s+/).filter(Boolean))
// Woorde wat ook in Afrikaans gebruik word (of algemene leenwoorde is) mag
// nie 'n liedjie op hul eie as Engels merk nie.
for (const shared of ['winter', 'spring', 'country', 'game', 'baby', 'song', 'songs', 'been', 'god']) {
  EN_STRICT.delete(shared)
}

// Unmiskenbaar Engelse titelwoorde vir meerwoordige titels. Afrikaanse titels
// wat toevallig een leenwoord bevat, bly behoue; twee of meer van hierdie
// woorde (of 'n herhaalde titel soos "Honey, Honey") is 'n sterk Engelse sein.
const EN_COMMON = new Set(`
dirty dancing midnight special next stop happiness honey blue tick chrome clouded hillbilly rock roll cotton fields rivers babylon white rose athens daughter darkness stormy weather kentucky avenue velvet black sad lisa master jack sunday beauty africa chicken fried suspicious minds spanish eyes royal hotel doin it right okay fine shut up pimp ride money shot mic drop chill pill side piece scattered thunder nights satin land sand cheryl marie lucky strike john west someday someway belinda carlisle
`.split(/\s+/).filter(Boolean))

const FOREIGN = new Set(`
je suis es sommes êtes sont avons avez ont été faire voir venir partir rester tomber les des une pour dans sur avec sans mon ma mes toi moi tu il elle nous vous ils elles pas jamais toujours aimer amour coeur vie nuit jour ciel terre mer étoile étoiles rêver rêve danser chanter bonjour adieu oui non qui quoi où comment pourquoi
ik jij hij zij wij jullie mijn jouw zijn hun naar nacht zee mensen kinderen meisje jongen vrienden liedje muziek dansen zingen spelen huilen lachen blijven zitten liggen lopen rijden vliegen voelen denken weten zien horen kijken praten zeggen vragen geven nemen krijgen brengen houden helpen zoeken vinden verliezen winnen sterven vergeten onthouden missen wachten beginnen eindigen altijd veel weinig samen zacht verdrietig vrij nieuw slecht dicht zuur
el los las por para con sin tus su sus corazón corazon vida noche día dia cielo tierra mar estrella estrellas sueño sueno quiero nunca siempre que una soy eres amo
você voce não nao coração coracao saudade meu minha pra tudo noite céu ceu terra estrela estrelas sonho quero
`.split(/\s+/).filter(Boolean))

function languageMarks(text) {
  const raw = String(text || '')
  const tokens = raw.toLowerCase().replace(/[’‘`´]/g, "'").match(LANG_TOKEN) || []
  const af = []
  const afw = []
  const en = []
  const enCommon = []
  const foreign = []
  for (const token of tokens) {
    const plain = token.normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    if (EN_COMMON.has(token) || EN_COMMON.has(plain)) enCommon.push(token)
    if (AF_CORE.has(token) || AF_CORE.has(plain)) af.push(token)
    else if (AF_WEAK.has(token) || AF_WEAK.has(plain)) afw.push(token)
    else if (EN_STRICT.has(token) || EN_STRICT.has(plain)) en.push(token)
    else if (FOREIGN.has(token) || FOREIGN.has(plain)) foreign.push(token)
  }
  if (/[ëêôûîï]/i.test(raw)) af.push('diacritic')
  if (/(tjie|tjies|jie|jies|heid|hede|skap)$/.test(tokens.join(' '))) af.push('dim')
  return { af: [...new Set(af)], afw: [...new Set(afw)], en: [...new Set(en)], enCommon, foreign: [...new Set(foreign)] }
}

function isAfrikaansDiscovered(item, afArtistSet) {
  const genre = String(item.genre || '')
  const title = languageMarks(item.title)
  const album = languageMarks(item.album || '')
  if (genre === 'Afrikaans') {
    if (title.foreign.length) return false
    if (title.en.length >= 2) return false
    if (title.en.length >= 1 && !title.af.length) return false
    if (title.enCommon.length >= 2) return false
    if (title.enCommon.length >= 1 && title.en.length >= 1) return false
    return true
  }
  if (!afArtistSet.has(item.artist)) return false
  if (title.foreign.length || title.en.length) return false
  if (title.af.length >= 2) return true
  if (title.af.length === 1 && title.afw.length >= 1) return true
  if (title.af.length === 1 && album.af.length >= 1) return true
  return false
}

function yearAllowed(cat, year) {
  if (cat === 'country') return year >= 1970 && year <= 2027
  if (cat === 'nuut') return year >= 2000 && year <= 2027
  if (cat === 'oud') return year < 2000
  return false
}

async function main() {
  mkdirSync(AUDIO_DIR, { recursive: true })
  mkdirSync(COVER_DIR, { recursive: true })
  mkdirSync(join(ROOT, 'tools'), { recursive: true })

  const meta = existsSync(META_FILE) && !REFRESH ? JSON.parse(await (await import('node:fs/promises')).readFile(META_FILE, 'utf8')) : {}
  const ids = new Set(SONGS.map(song => song.id))
  if (ids.size !== SONGS.length) throw new Error('Daar is dubbele liedjie-ids')
  const titles = new Set(SONGS.map(song => norm(song.title)))
  if (titles.size !== SONGS.length) throw new Error('Daar is dubbele titels')

  const pending = []
  let requestCount = 0
  for (const song of SONGS) {
    const haveAudio = existsSync(join(AUDIO_DIR, `${song.id}.mp3`)) && existsSync(join(COVER_DIR, `${song.id}.jpg`))
    let entry = meta[song.id]
    const fresh = entry && !REFRESH && Math.abs(Number(entry.year) - song.year) <= 1 && entry.title && entry.artist
    if (haveAudio && fresh) {
      console.log(`✓ ${song.id} (klaar)`)
      continue
    }
    if (!fresh) {
      if (requestCount > 0) await sleep(1700)
      requestCount++
      process.stdout.write(`… soek ${song.id} … `)
      const item = await search(song)
      console.log(`${item.trackName} — ${item.artistName} (${String(item.releaseDate).slice(0, 4)})`)
      entry = {
        id: song.id,
        cat: song.cat,
        title: song.title,
        artist: song.artist,
        year: song.year,
        album: song.album,
        fact: song.fact,
        itunes: {
          trackId: item.trackId,
          trackName: item.trackName,
          artistName: item.artistName,
          collectionName: item.collectionName,
          releaseDate: item.releaseDate,
          previewUrl: item.previewUrl,
          artworkUrl: item.artworkUrl100.replace(/100x100bb\.jpg$/, '600x600bb.jpg'),
          trackViewUrl: item.trackViewUrl,
        },
      }
      meta[song.id] = entry
      writeFileSync(META_FILE, JSON.stringify(meta, null, 2) + '\n')
    }
    pending.push(song)
  }

  let done = 0
  await mapLimit(pending, 4, async song => {
    const entry = meta[song.id]
    const audioPath = join(AUDIO_DIR, `${song.id}.mp3`)
    const coverPath = join(COVER_DIR, `${song.id}.jpg`)
    const tmpAudio = join('/tmp', `raai-${song.id}.m4a`)
    if (!existsSync(coverPath) || REFRESH) {
      await download(entry.itunes.artworkUrl, coverPath)
    }
    if (!existsSync(audioPath) || REFRESH) {
      await download(entry.itunes.previewUrl, tmpAudio)
      try {
        execFileSync(FFMPEG, [
          '-hide_banner', '-loglevel', 'error', '-y',
          '-ss', String(SOURCE_START), '-t', String(CLIP_SECONDS), '-i', tmpAudio,
          '-af', 'afade=t=in:st=0:d=0.35,afade=t=out:st=13:d=1.0,loudnorm=I=-15:TP=-1.5:LRA=7',
          '-ac', '2', '-ar', '44100', '-c:a', 'libmp3lame', '-b:a', '112k',
          '-map_metadata', '-1', '-id3v2_version', '3',
          audioPath,
        ], { stdio: ['ignore', 'ignore', 'pipe'] })
      } finally {
        try { (await import('node:fs')).rmSync(tmpAudio, { force: true }) } catch {}
      }
    }
    done++
    console.log(`⇣ (${done}/${pending.length}) ${song.id}`)
  })

  const youtubeMap = existsSync(YOUTUBE_MAP_FILE) ? JSON.parse(readFileSync(YOUTUBE_MAP_FILE, 'utf8')) : {}
  const youtubeIdFor = (id) => {
    const entry = youtubeMap[id]
    if (!entry) return null
    return typeof entry === 'string' ? entry : (entry.videoId || null)
  }

  // Finale data vir die speletjie: gekureerde liedjies (plaaslik) + ontdekte liedjies (iTunes-voorskoue op afstand)
  const curatedSongs = SONGS
    .filter(song => yearAllowed(song.cat, song.year) && !isAiArtist(song.artist))
    .map(song => {
      const entry = meta[song.id]
      return {
        id: song.id,
        cat: song.cat,
        title: song.title,
        artist: song.artist,
        year: song.year,
        fact: song.fact,
        audio: `assets/audio/${song.id}.mp3`,
        cover: `assets/covers/${song.id}.jpg`,
        source: entry.itunes.trackViewUrl,
        yt: youtubeIdFor(song.id),
      }
    })

  const seenIds = new Set(curatedSongs.map(song => song.id))
  const discovered = existsSync(DISCOVERED_FILE) ? JSON.parse(readFileSync(DISCOVERED_FILE, 'utf8')) : []
  const discoveredList = Array.isArray(discovered) ? discovered : []
  const afArtistSet = new Set(
    discoveredList
      .filter(item => item && item.cat !== 'country' && item.genre === 'Afrikaans' && item.artist)
      .map(item => item.artist)
  )
  const remoteSongs = []
  for (const item of discoveredList) {
    if (!item || !item.id || seenIds.has(item.id)) continue
    if (!/^https:\/\//.test(item.previewUrl || '') || !/^https:\/\//.test(item.artworkUrl || '')) continue
    if (!item.title || !item.artist || !Number.isFinite(Number(item.year))) continue
    if (isAiArtist(item.artist)) continue
    const storedCat = ['nuut', 'oud', 'country'].includes(item.cat) ? item.cat : 'country'
    const year = Number(item.year)
    const cat = storedCat === 'country' ? 'country' : (year >= 2000 ? 'nuut' : 'oud')
    if (!yearAllowed(cat, year)) continue
    if (cat !== 'country' && !isAfrikaansDiscovered(item, afArtistSet)) continue
    seenIds.add(item.id)
    remoteSongs.push({
      id: item.id,
      cat,
      title: String(item.title).trim(),
      artist: String(item.artist).trim(),
      year,
      audio: item.previewUrl,
      cover: item.artworkUrl,
      trackId: item.trackId,
      yt: youtubeIdFor(item.id),
    })
  }
  const allSongs = [...curatedSongs, ...remoteSongs]
  // Slegs liedjies met 'n YouTube-koppeling kan van 0:00 af speel; lawns die
  // iTunes-voorskou (wat dikwels in die middel van die lied begin) oor.
  // Ontdubbel ook op video-ID sodat dieselfde opname nie twee keer in 'n
  // wedstryd kan voorkom nie.
  const seenYoutube = new Set()
  const songs = []
  for (const song of allSongs) {
    if (!song.yt || seenYoutube.has(song.yt)) continue
    seenYoutube.add(song.yt)
    songs.push(song)
  }
  const skipped = allSongs.length - songs.length
  const packs = {
    nuut: { ...CATEGORIES.nuut },
    oud: { ...CATEGORIES.oud },
    country: { ...CATEGORIES.country },
    volle: {
      label: 'Volle Trefferlys',
      short: 'Volle reeks',
      range: 'Alles gemeng',
      blurb: 'Afrikaans 2000–2027, goue oue van voor 2000 en country 1970–2027 deurmekaar — die volle musiekreis.',
    },
  }
  // Kompakte formaat: een ry per liedjie, sodat 30 000+ liedjies vinnig laai.
  const fields = ['id', 'cat', 'title', 'artist', 'year', 'fact', 'audio', 'cover', 'source', 'trackId', 'yt']
  const compactSongs = songs.map(song => fields.map(field => (song[field] === undefined ? null : song[field])))
  const payload = JSON.stringify({ format: 'compact-v1', fields, songs: compactSongs, packs })
    .replace(/</g, '\\u003c')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029')
  const output = `/* Automaties gegenereer deur tools/fetch-music.mjs — moenie met die hand wysig nie. */\nwindow.MUSIC_DATA = ${payload};\n`
  writeFileSync(DATA_FILE, output)
  console.log(`\nKlaar: ${songs.length} liedjies met YouTube-bron (${curatedSongs.length} plaaslik + ${remoteSongs.length} ontdek, ${skipped} sonder bron oorgeslaan) → ${DATA_FILE}`)
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch(error => { console.error('\nFout:', error); process.exit(1) })
}
