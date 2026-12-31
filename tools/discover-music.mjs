#!/usr/bin/env node
/**
 * Ontdek ’n groot Afrikaanse en country-katalogus uit die iTunes Search API
 * (ZA-winkel) en skryf dit na tools/discovered-songs.json.
 *
 * Die gekureerde liedjies in tools/music-meta.json word nooit oorgeskryf nie.
 * Vooruitspoort word in ’n JSONL-kas in /tmp/opencode gestoor, sodat ’n
 * lang ontdekkingstog hervat kan word sonder om dieselfde kunstenaars weer
 * te bevraag.
 *
 * Gebruik:
 *   node tools/discover-music.mjs --target=30000
 *   node tools/discover-music.mjs --target=30000 --per-artist=150
 */
import { appendFileSync, existsSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const META_FILE = join(ROOT, 'tools', 'music-meta.json')
const DISCOVERED_FILE = join(ROOT, 'tools', 'discovered-songs.json')
const CACHE_FILE = process.env.DISCOVERY_CACHE || '/tmp/opencode/music-discovery-cache.jsonl'
const arg = name => Number((process.argv.find(item => item.startsWith(`--${name}=`)) || '').split('=')[1]) || 0
const TARGET_TOTAL = arg('target') || 30000
const PER_ARTIST = arg('per-artist') || 150
const REQUEST_DELAY = arg('delay') || 2000
const REQUEST_LIMIT = 200
const COUNTRY = 'ZA'
const TARGET_NEW = Math.max(0, TARGET_TOTAL)

const AFRIKAANS_ARTISTS = [
  'Spoegwolf', 'Die Heuwels Fantasties', 'Francois van Coke', 'Karen Zoid',
  'Brendan Peyper', 'Snotkop', 'Droomsindroom', 'Elandré', 'Bernice West',
  'Nicholis Louw', 'Robbie Wessels', 'Demi Lee Moore', 'Appel',
  'Juanita du Plessis', 'Franja du Plessis', 'Ruan Josh', 'Kurt Darren',
  'Die Campbells', 'Bok van Blerk', 'Steve Hofmeyr', 'Gerhard Steyn',
  'Arno Jordaan', 'Ray Dylan', 'Adam', 'Eloff', 'Riaan Benadé',
  'Jay & Lianie May', 'Bobby van Jaarsveld', 'Karlien van Jaarsveld',
  'Riana Nel', 'Tarryn Lamb', 'Monique Steyn', 'Jennifer Zamudio',
  'Refentse', 'Tres Or', 'Romanz', 'Die Broers', 'Klipwerf', 'Pieter Koen',
  'Dirk van der Westhuizen', 'Loufi', 'Jack Parow', 'Fokofpolisiekar',
  'Van Coke Kartel', 'Straatligkinders', 'Glaskas', 'Die Melktert Kommissie',
  'Chris Chameleon', 'Koos Kombuis', 'Valiant Swart', 'Anton Goosen',
  'Laurika Rauch', 'Koos du Plessis', 'Sonja Herholdt', 'Bles Bridges',
  'Lucas Maree', 'Theuns Jordaan', 'Johannes Kerkorrel', 'David Kramer',
  'Stef Bos', 'Amanda Strydom', 'Anneli van Rooyen', 'Rina Hugo', 'Nianell',
  'Gé Korsten', 'Groep Twee', 'Min Shaw', 'Ricus Nel', 'Juan Boucher',
  'Jo Black', 'Andriëtte', 'Ryno Velvet', 'Jan Blohm', 'Foto Na Dans',
  'Albert de Wet', 'Dozi', 'Leon Schuster', 'Janie Bay', 'Irene-Louise Van Wyk',
  'Carike Keuzenkamp', 'Nic Stevens', 'HartEcho Vox', 'Danie Nieuwoudt',
  'Willem Botha', 'Jak de Priester', 'Jannie du Toit', 'Chris Louw',
  'Vaughan Gardiner', 'Riaan van Niekerk', 'Manie Jackson', 'Jaco Botha',
  'Lize Beekman', 'Luna Paige', 'Marilou', 'Lani Coetzee', 'Die Piesangs',
  'Sakkie Prins', 'Worsie Visser', 'Klawerjas', 'Boere Orkes', 'Die Ventertjies',
  'Die Ghita', 'Kalahari', 'Jannie Moolman', 'Karin Hougaard',
  'Jaco Labuschagne', 'Nicky Smit', 'Wikus Botma', 'Veronique',
  'Irene-Louise', 'Karen Zoid', 'Francois van Coke', 'Spoegwolf'
]

const COUNTRY_ARTISTS = [
  'Johnny Cash', 'Dolly Parton', 'Willie Nelson', 'Kenny Rogers',
  'Patsy Cline', 'John Denver', 'Hank Williams', 'Merle Haggard',
  'Loretta Lynn', 'Tammy Wynette', 'George Jones', 'Conway Twitty',
  'Waylon Jennings', 'Glen Campbell', 'Charley Pride', 'Reba McEntire',
  'Alan Jackson', 'George Strait', 'Garth Brooks', 'Shania Twain',
  'Tim McGraw', 'Faith Hill', 'Trisha Yearwood', 'Vince Gill', 'Clint Black',
  'Brooks & Dunn', 'Dixie Chicks', 'The Chicks', 'Keith Urban', 'Brad Paisley',
  'Carrie Underwood', 'Miranda Lambert', 'Blake Shelton', 'Luke Bryan',
  'Jason Aldean', 'Florida Georgia Line', 'Thomas Rhett', 'Sam Hunt',
  'Chris Stapleton', 'Kacey Musgraves', 'Maren Morris', 'Zach Bryan',
  'Morgan Wallen', 'Luke Combs', 'Lainey Wilson', 'Cody Johnson', 'Jelly Roll',
  'Post Malone', 'Shaboozey', 'Darius Rucker', 'Dierks Bentley', 'Eric Church',
  'Jon Pardi', 'Kane Brown', 'Old Dominion', 'Lady A', 'Little Big Town',
  'Rascal Flatts', 'Kenny Chesney', 'Toby Keith', 'Randy Travis',
  'Travis Tritt', 'Dwight Yoakam', 'Emmylou Harris', 'Linda Ronstadt',
  'Alabama', 'Roan Ash', 'Adam Tas',
  'Kris Kristofferson', 'Hank Williams Jr.', 'Buck Owens', 'Porter Wagoner',
  'Jim Reeves', 'Eddy Arnold', 'Ernest Tubb', 'Lefty Frizzell', 'Kitty Wells',
  'Connie Smith', 'Wanda Jackson', 'Webb Pierce', 'Faron Young',
  'Marty Robbins', 'Sonny James', 'Freddy Fender', 'Mel Tillis', 'Crystal Gayle',
  'Tanya Tucker', 'Barbara Mandrell', 'The Oak Ridge Boys', 'Ronnie Milsap',
  'Don Williams', 'John Anderson', 'Ricky Skaggs', 'Keith Whitley',
  'Vern Gosdin', 'Gene Watson', 'Mark Chesnutt', 'Tracy Lawrence',
  'Clay Walker', 'Neal McCoy', 'John Michael Montgomery', 'Sammy Kershaw',
  'Collin Raye', 'Shenandoah', 'Diamond Rio', 'BlackHawk', 'Restless Heart',
  'Little Texas', 'Confederate Railroad', 'Sawyer Brown', 'Lonestar',
  'Trick Pony', 'Montgomery Gentry', 'Big & Rich', 'Gretchen Wilson',
  'Kelsea Ballerini', 'Mickey Guyton', 'Gabby Barrett', 'Ingrid Andress',
  'Tenille Townes', 'Tenille Arts', 'Lauren Alaina', 'Dan + Shay',
  'Lady Antebellum', 'Sugarland', 'Jo Dee Messina', 'Sara Evans',
  'Lee Ann Womack', 'Pam Tillis', 'Mary Chapin Carpenter', 'Kathy Mattea',
  'Suzy Bogguss', 'Wynonna', 'The Judds', 'Randy Houser', 'Justin Moore',
  'Chris Young', 'Josh Turner', 'Craig Morgan', 'Joe Nichols', 'Trace Adkins',
  'Rodney Atkins', 'Billy Currington', 'Gary Allan', 'Easton Corbin',
  'Brett Eldredge', 'Dustin Lynch', 'Cole Swindell', 'Dylan Scott',
  'Russell Dickerson', 'Michael Ray', 'Matt Stell', 'Nate Smith',
  'Bailey Zimmerman', 'Parker McCollum', 'Jordan Davis', 'Mitchell Tenpenny',
  'Chris Lane', 'Granger Smith', 'Riley Green', 'Hardy', 'ERNEST', 'Zach Top',
  'Dylan Gossett', 'Wyatt Flores', 'Charles Wesley Godwin', 'Turnpike Troubadours',
  'Old Crow Medicine Show', 'The Avett Brothers', 'Jason Isbell',
  'Sturgill Simpson', 'Tyler Childers', 'Colter Wall', 'Cody Jinks',
  'Whiskey Myers', 'Cross Canadian Ragweed', 'Randy Rogers Band',
  'Josh Abbott Band', 'Midland', 'Brothers Osborne', 'LoCash',
  'Thompson Square', 'Maddie & Tae', 'Lauren Watkins', 'Avery Anna',
  'Megan Moroney', 'Conner Smith', 'Kylie Morgan', 'Alana Springsteen',
  'Tucker Wetmore', 'Dasha', 'BRELAND', 'Shy Carter', 'Blanco Brown',
  'Niko Moon', 'Russell Dickerson', 'Dylan Marlowe', 'Kameron Marlowe',
  'Jackson Dean', 'Chayce Beckham', 'Drew Baldridge', 'Dillon Carmichael',
  'Travis Denning', 'Jameson Rodgers', 'Morgan Evans', 'Chris Janson',
  'Aaron Watson', 'Kevin Fowler', 'Pat Green', 'Cory Morrow', 'Roger Creager',
  'Robert Earl Keen', 'Guy Clark', 'Townes Van Zandt', 'Steve Earle',
  'Lucinda Williams', 'Gillian Welch', 'Alison Krauss', 'Ricky Skaggs',
  'Sam Bush', 'Del McCoury', 'The Stanley Brothers', 'Bill Monroe',
  'Flatt & Scruggs', 'Doc Watson', 'The Carter Family', 'Jimmie Rodgers'
]

const AFRIKAANS_TERMS = [
  'afrikaans', 'afrikaanse musiek', 'afrikaanse liedjies', 'afrikaans pop',
  'afrikaans rock', 'afrikaans country', 'afrikaans sokkie', 'sokkie',
  'vastrap', 'boeremusiek', 'klipwerf', 'afrikaans gospel', 'afrikaans hip hop',
  'afrikaans rap', 'afrikaans dans', 'afrikaans 80s', 'afrikaans 90s',
  'afrikaans 2000s', 'afrikaans 2010s', 'afrikaans 2020s', 'suid afrikaans',
  'kaapse musiek', 'boere orkes', 'afrikaans ballades', 'afrikaans liefdesliedjies',
  'afrikaanse kunstenaars', 'afrikaans treffers', 'afrikaans r&b'
]

const COUNTRY_TERMS = [
  'country', 'country music', 'classic country', 'modern country',
  'outlaw country', 'country rock', 'country pop', 'bluegrass', 'americana',
  'nashville', 'red dirt', 'texas country', 'country hits', 'country love songs',
  'female country', 'country legends', 'bro country', 'country gospel',
  'country duets', 'country party', 'cowboy songs', 'western songs',
  'grand ole opry', 'country 90s', 'country 2000s', 'country 2010s',
  'country 2020s', 'country ballads', 'country drinking songs', 'southern rock',
  'alt country', 'country soul', 'country radio', 'country charts',
  'country singers', 'country songwriters', 'country live', 'country acoustic'
]

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms))

const norm = value => String(value || '')
  .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  .replace(/&/g, ' and ')
  .replace(/[’‘`´]/g, "'")
  .toLowerCase()
  .replace(/[^a-z0-9]+/g, ' ')
  .trim()

const AF_FILTER_VERSION = 2
const EXPLICIT_AF_KEYS = new Set(AFRIKAANS_ARTISTS.map(norm))

const BAD_TITLE = /\b(karaoke|tribute|made famous|originally performed|instrumental|backing track|lullaby|rockabye|8-bit|ringtone|in the style of|as made famous|workout|fitness|a cappella|acapella|cover version|commentary|interview)\b/i
const BAD_ALBUM = /\b(karaoke|tribute|made famous|originally performed|backing track|lullaby|rockabye|8-bit|ringtone|in the style of|workout|fitness|a cappella|acapella|cover)\b/i
const EXTRA_VERSION = /\b(live|unplugged|remix|rerecorded|re-recorded|re recorded|demo|acoustic version|instrumental)\b/i
const COMPILATION = /\b(greatest hits|best of|essential|collection|anthology|platinum|ultimate|very best|hits|gold|number ones|definitive|icons|story|playlist)\b/i
const COUNTRY_GENRE = /country|americana|bluegrass|folk|singer\/songwriter/i

function cleanTrackName(raw) {
  return String(raw || '')
    .replace(/\s*[([{]\s*(?:feat\.?|ft\.?|with)\s+[^)\]}]*[)\]}]/gi, '')
    .replace(/\s+(?:feat\.?|ft\.?)\s+.+$/i, '')
    .replace(/\s+-\s+(?:Single|EP)\s*$/i, '')
    .replace(/\s+/g, ' ')
    .trim()
}

function slugify(value) {
  const slug = norm(value).replace(/\s+/g, '-').replace(/^-+|-+$/g, '').slice(0, 64)
  return slug || 'liedjie'
}

function paddedIncludes(haystack, needle) {
  return ` ${haystack} `.includes(` ${needle} `)
}

function coverUrl(item) {
  return String(item.artworkUrl100 || '').replace('100x100bb', '400x400bb')
}

function makeAlbumName(value) {
  const clean = String(value || '').replace(/\s+-\s+(Single|EP)$/i, '').trim()
  return clean.length > 60 ? `${clean.slice(0, 57).trim()}…` : clean
}

async function apiSearch(term) {
  let lastError
  for (let attempt = 0; attempt < 8; attempt++) {
    try {
      const url = `https://itunes.apple.com/search?term=${encodeURIComponent(term)}&entity=song&limit=${REQUEST_LIMIT}&country=${COUNTRY}`
      const response = await fetch(url, {
        signal: AbortSignal.timeout(25000),
        headers: { 'user-agent': 'RaaiDieLied/2.0 (static music quiz)' },
      })
      const text = await response.text()
      if (response.status === 429 || response.status === 403 || /rate limit/i.test(text.slice(0, 100))) {
        throw new Error(`iTunes het versoeke beperk (HTTP ${response.status})`)
      }
      if (!response.ok) throw new Error(`iTunes HTTP ${response.status}`)
      const data = JSON.parse(text)
      return Array.isArray(data.results) ? data.results : []
    } catch (error) {
      lastError = error
      const wait = 10000 * (attempt + 1)
      console.warn(`  ↻ ${term}: ${error.message} — wag ${Math.round(wait / 1000)}s`)
      await sleep(wait)
    }
  }
  throw lastError
}

function buildCandidates(artist, results, { group, explicit }) {
  const artistNorm = norm(artist)
  const rows = []

  // Geoesde Afrikaanse kunstenaars moet werklik Afrikaanse musiek lewer.
  // Soekresultate vir "afrikaans" bevat soms ook SA house, amapiano of R&B;
  // dié kunstenaars het nie genoeg liedjies met die Afrikaans-genre nie.
  if (group === 'af' && !explicit) {
    let exactTotal = 0
    let exactAfrikaans = 0
    for (const item of results) {
      if (!item || item.kind !== 'song') continue
      if (norm(item.artistName) !== artistNorm) continue
      exactTotal++
      if (item.primaryGenreName === 'Afrikaans') exactAfrikaans++
    }
    const share = exactTotal ? exactAfrikaans / exactTotal : 0
    if (exactAfrikaans < 3 || share < 0.08) return []
  }

  results.forEach((item, index) => {
    if (!item || item.kind !== 'song' || !item.previewUrl || !item.artworkUrl100 || !item.trackViewUrl) return
    if (!item.trackId || !item.releaseDate) return

    const artistName = String(item.artistName || '').replace(/\s+/g, ' ').trim()
    const artistNameNorm = norm(artistName)
    const exactArtist = artistNameNorm === artistNorm
    const collabArtist = artistNameNorm.startsWith(`${artistNorm} and `)
      || artistNameNorm.startsWith(`${artistNorm} feat`)
      || artistNameNorm.startsWith(`${artistNorm} ft `)
      || artistNameNorm.startsWith(`${artistNorm} with `)
      || artistNameNorm.startsWith(`${artistNorm} x `);
    if (!artistNameNorm || (!exactArtist && !collabArtist)) return

    const rawTitle = String(item.trackName || '').trim()
    if (!rawTitle || rawTitle.length > 120) return
    if (BAD_TITLE.test(rawTitle) || EXTRA_VERSION.test(rawTitle)) return

    const collectionName = String(item.collectionName || '').trim()
    if (BAD_ALBUM.test(collectionName)) return

    if (group === 'country' && !explicit) {
      const genre = String(item.primaryGenreName || '')
      if (!COUNTRY_GENRE.test(genre)) return
    }

    const title = cleanTrackName(rawTitle)
    if (!title || title.length < 2 || title.length > 95) return

    const year = Number(String(item.releaseDate).slice(0, 4))
    if (!Number.isFinite(year) || year < 1920 || year > 2027) return

    let score = -index * 0.32
    if (exactArtist) score += 60
    else score += 34
    if (COMPILATION.test(collectionName)) score -= 10
    if (/\b(single|ep)\b/i.test(collectionName)) score += 3
    if (rawTitle.length > 70) score -= 4

    rows.push({
      item,
      index,
      score,
      artistName,
      title,
      titleNorm: norm(title),
      collectionName,
      year,
      rawTitle,
    })
  })

  rows.sort((a, b) => b.score - a.score || a.index - b.index)

  const seenTitles = new Set()
  const picked = []
  for (const row of rows) {
    if (seenTitles.has(row.titleNorm)) continue
    seenTitles.add(row.titleNorm)
    picked.push(row)
    if (picked.length >= PER_ARTIST) break
  }

  return picked.map(row => ({
    cat: group === 'af' ? (row.year >= 2000 ? 'nuut' : 'oud') : 'country',
    title: row.title,
    artist: row.artistName,
    year: row.year,
    album: makeAlbumName(row.collectionName),
    trackId: row.item.trackId,
    previewUrl: row.item.previewUrl,
    artworkUrl: coverUrl(row.item),
    genre: row.item.primaryGenreName || '',
  }))
}

function harvestArtists(results, group) {
  const names = []
  for (const item of results) {
    if (!item || !item.artistName) continue
    const name = String(item.artistName).replace(/\s+/g, ' ').trim()
    if (!name || name.length > 55) continue
    if (/\b(various|karaoke|tribute|cover|hits)\b/i.test(name)) continue
    if (/[&,]|\sx\s|\bfeat\.?\b|\bft\.?\b|\bwith\b/i.test(name)) continue
    names.push(name)
  }
  return { group, names }
}

function loadCache() {
  const harvest = { af: new Map(), country: new Map() }
  const artists = new Map()
  if (!existsSync(CACHE_FILE)) return { harvest, artists }
  const lines = readFileSync(CACHE_FILE, 'utf8').split('\n').filter(Boolean)
  for (const line of lines) {
    try {
      const record = JSON.parse(line)
      if (record.kind === 'harvest') {
        const bucket = harvest[record.group]
        if (bucket && Array.isArray(record.names)) {
          for (const name of record.names) bucket.set(norm(name), name)
        }
      } else if (record.kind === 'artist') {
        // Ou kasinskrywings vir geoesde Afrikaanse kunstenaars is sonder die
        // genrefilter gebou en moet opnuut bevraag word.
        const legacySafe = record.group !== 'af' || EXPLICIT_AF_KEYS.has(norm(record.artist))
        const filtered = record.filterVersion === AF_FILTER_VERSION
        const hasGenre = record.group !== 'af'
          || (Array.isArray(record.candidates) && record.candidates.every(candidate => typeof candidate.genre === 'string'))
        if (record.group === 'af' && (!legacySafe || !filtered || !hasGenre)) continue
        artists.set(`${record.group}::${norm(record.artist)}`, record.candidates || [])
      }
    } catch {
      /* skip korrupte kaslyn */
    }
  }
  return { harvest, artists }
}

function appendCache(record) {
  try {
    appendFileSync(CACHE_FILE, `${JSON.stringify(record)}\n`)
  } catch (error) {
    console.warn(`  ! kon nie kas bywerk nie: ${error.message}`)
  }
}

function uniqueArtists(names) {
  const map = new Map()
  for (const name of names) {
    const key = norm(name)
    if (!key) continue
    if (!map.has(key)) map.set(key, name)
  }
  return Array.from(map.values())
}

function makeUniqueId(title, usedIds) {
  const base = slugify(title)
  let id = base
  if (usedIds.has(id)) {
    let n = 2
    while (usedIds.has(`${base}-${n}`)) n++
    id = `${base}-${n}`
  }
  usedIds.add(id)
  return id
}

function selectDiscovered(lists, target, reservedIds, reservedTrackIds, reservedArtistTitles) {
  const usedIds = new Set(reservedIds)
  const usedTrackIds = new Set(reservedTrackIds)
  const usedArtistTitles = new Set(reservedArtistTitles)
  const selected = []

  const maxDepth = lists.reduce((max, list) => Math.max(max, list.length), 0)
  for (let depth = 0; depth < maxDepth && selected.length < target; depth++) {
    let addedThisDepth = 0
    for (const list of lists) {
      if (selected.length >= target) break
      const candidate = list[depth]
      if (!candidate) continue
      if (usedTrackIds.has(candidate.trackId)) continue
      const pair = `${norm(candidate.artist)}|${norm(candidate.title)}`
      if (usedArtistTitles.has(pair)) continue
      const id = makeUniqueId(candidate.title, usedIds)
      usedTrackIds.add(candidate.trackId)
      usedArtistTitles.add(pair)
      selected.push({
        id,
        cat: candidate.cat,
        title: candidate.title,
        artist: candidate.artist,
        year: candidate.year,
        album: candidate.album,
        trackId: candidate.trackId,
        previewUrl: candidate.previewUrl,
        artworkUrl: candidate.artworkUrl,
        genre: candidate.genre || '',
      })
      addedThisDepth++
    }
    if (addedThisDepth === 0 && depth > 0) {
      // geen kandidate op hierdie diepte nie — kyk net die volgende diepte
    }
  }
  return selected
}

async function main() {
  if (!existsSync(META_FILE)) throw new Error('tools/music-meta.json ontbreek — laat eers fetch-music.mjs loop.')
  const meta = JSON.parse(readFileSync(META_FILE, 'utf8'))
  const reservedIds = new Set()
  const reservedTrackIds = new Set()
  const reservedArtistTitles = new Set()
  for (const [id, entry] of Object.entries(meta)) {
    reservedIds.add(id)
    if (entry?.itunes?.trackId) reservedTrackIds.add(entry.itunes.trackId)
    if (entry?.title && entry?.artist) {
      reservedArtistTitles.add(`${norm(entry.artist)}|${norm(entry.title)}`)
    }
  }
  const targetNew = TARGET_NEW
  console.log(`Doel: ${targetNew} nuwe liedjies (plus ${reservedIds.size} gekureer = ${targetNew + reservedIds.size})`)
  console.log(`Kas: ${CACHE_FILE}`)

  const cache = loadCache()
  const harvestDefs = [
    ...AFRIKAANS_TERMS.map(term => ({ group: 'af', term })),
    ...COUNTRY_TERMS.map(term => ({ group: 'country', term })),
  ]

  // 1. Versamel kunstenaars uit soekterme.
  for (const def of harvestDefs) {
    const key = `${def.group}::${norm(def.term)}`
    if (cache.harvest[def.group].has(`__done__${key}`)) continue
    const doneKey = `__done__${key}`
    if (cache.harvest[def.group].has(doneKey)) continue
    process.stdout.write(`  ⌕ [terme/${def.group}] ${def.term} … `)
    let results = []
    try {
      results = await apiSearch(def.term)
    } catch (error) {
      console.log(`misluk (${error.message})`)
      continue
    }
    const { names } = harvestArtists(results, def.group)
    for (const name of names) cache.harvest[def.group].set(norm(name), name)
    cache.harvest[def.group].set(doneKey, doneKey)
    appendCache({ kind: 'harvest', group: def.group, term: def.term, names })
    console.log(`${names.length} kunstenaars (${results.length} treffers)`)
    await sleep(REQUEST_DELAY)
  }

  const harvestAf = Array.from(cache.harvest.af.entries())
    .filter(([key]) => !key.startsWith('__done__'))
    .map(([, name]) => name)
  const harvestCountry = Array.from(cache.harvest.country.entries())
    .filter(([key]) => !key.startsWith('__done__'))
    .map(([, name]) => name)
  console.log(`\nGeborgde kunstenaars: ${harvestAf.length} Afrikaans, ${harvestCountry.length} country`)

  // 2. Bou kunstenarlys: gekureerde/eksplisiete name eerste, dan oes name.
  const queue = []
  const seenKeys = new Set()
  const pushArtist = (group, artist, explicit) => {
    const key = `${group}::${norm(artist)}`
    if (!norm(artist) || seenKeys.has(key)) return
    seenKeys.add(key)
    queue.push({ group, artist, explicit, key })
  }
  for (const artist of uniqueArtists(AFRIKAANS_ARTISTS)) pushArtist('af', artist, true)
  for (const artist of uniqueArtists(COUNTRY_ARTISTS)) pushArtist('country', artist, true)
  for (const artist of uniqueArtists(harvestAf)) pushArtist('af', artist, false)
  for (const artist of uniqueArtists(harvestCountry)) pushArtist('country', artist, false)

  console.log(`Kunstenarlys: ${queue.length} unieke kunstenaars`)

  const lists = []
  let capacity = 0
  let processedNew = 0
  let requestCount = 0
  const buffer = 800

  function addList(candidates) {
    if (candidates.length) {
      lists.push(candidates)
      capacity += candidates.length
    }
  }

  // Laai reeds gekaste kunstenaars eerste, in kunstenarlys-orde.
  for (const item of queue) {
    if (cache.artists.has(item.key)) addList(cache.artists.get(item.key))
  }
  console.log(`Van kas: ${lists.length} kunstenaars, ${capacity} kandidate`)

  // 3. Bevraag ontbrekende kunstenaars tot ons genoeg kandidate het.
  for (let i = 0; i < queue.length && capacity < targetNew + buffer; i++) {
    const item = queue[i]
    if (cache.artists.has(item.key)) continue
    process.stdout.write(`  [${i + 1}/${queue.length}] ${item.artist} (${item.group}) … `)
    let results = []
    try {
      results = await apiSearch(item.artist)
    } catch (error) {
      console.log(`misluk (${error.message})`)
      cache.artists.set(item.key, [])
      appendCache({ kind: 'artist', group: item.group, artist: item.artist, explicit: item.explicit, filterVersion: AF_FILTER_VERSION, candidates: [] })
      continue
    }
    const candidates = buildCandidates(item.artist, results, { group: item.group, explicit: item.explicit })
    cache.artists.set(item.key, candidates)
    appendCache({ kind: 'artist', group: item.group, artist: item.artist, explicit: item.explicit, filterVersion: AF_FILTER_VERSION, candidates })
    addList(candidates)
    processedNew++
    console.log(`${candidates.length} kandidate (${results.length} treffers) — kapasiteit ${capacity}`)
    requestCount++
    await sleep(REQUEST_DELAY)
    if (processedNew % 25 === 0 && capacity > 0) {
      const partialLists = queue
        .filter(entry => cache.artists.has(entry.key))
        .map(entry => cache.artists.get(entry.key))
        .filter(list => list.length)
      const partial = selectDiscovered(partialLists, targetNew, reservedIds, reservedTrackIds, reservedArtistTitles)
      writeFileSync(DISCOVERED_FILE, `${JSON.stringify(partial)}\n`)
      console.log(`  ✎ tussentyds: ${partial.length} liedjies gestoor`)
    }
  }

  // 4. Finale keuse in rondte-verdeling oor alle kunstenarlyste.
  const orderedLists = queue
    .map(entry => cache.artists.get(entry.key))
    .filter(list => Array.isArray(list) && list.length)
  const selected = selectDiscovered(orderedLists, targetNew, reservedIds, reservedTrackIds, reservedArtistTitles)
  writeFileSync(DISCOVERED_FILE, `${JSON.stringify(selected)}\n`)

  const byCat = selected.reduce((acc, song) => {
    acc[song.cat] = (acc[song.cat] || 0) + 1
    return acc
  }, {})
  console.log(`\nKlaar: ${selected.length} ontdekte liedjies (${JSON.stringify(byCat)}) + ${reservedIds.size} gekureer = ${selected.length + reservedIds.size}`)
  console.log(`→ ${DISCOVERED_FILE}`)
}

main().catch(error => {
  console.error('\nFout:', error)
  process.exit(1)
})
