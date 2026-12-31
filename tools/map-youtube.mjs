#!/usr/bin/env node
/**
 * Koppel elke liedjie in data.js aan 'n amptelike YouTube-video sodat die
 * speletjie die liedjie van sy werklike begin (0:00) kan speel.
 *
 * Gebruik:
 *   node tools/map-youtube.mjs                 # alles wat kortkom
 *   node tools/map-youtube.mjs --refresh       # alles weer soek
 *   node tools/map-youtube.mjs --limit=500     # slegs eerste 500 nuwe liedjies
 *
 * Die resultaat word in tools/youtube-map.json gestoor. Tydelike vordering
 * word in YT_CACHE (standaard /tmp/opencode/yt-map-cache.jsonl) gehou.
 */
import { appendFileSync, existsSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import vm from 'node:vm'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const DATA_FILE = join(ROOT, 'data.js')
const MAP_FILE = join(ROOT, 'tools', 'youtube-map.json')
const CACHE_FILE = process.env.YT_CACHE || '/tmp/opencode/yt-map-cache.jsonl'
const REFRESH = process.argv.includes('--refresh')
const LIMIT = Number((process.argv.find(a => a.startsWith('--limit=')) || '').split('=')[1]) || 0
const CONCURRENCY = Number((process.argv.find(a => a.startsWith('--concurrency=')) || '').split('=')[1]) || 8
const MIN_SCORE = 70

const sandbox = { window: {} }
vm.runInNewContext(readFileSync(DATA_FILE, 'utf8'), sandbox, { filename: 'data.js' })
const raw = sandbox.window.MUSIC_DATA
const songs = raw.songs.map(row => {
  const song = {}
  raw.fields.forEach((field, i) => {
    if (row[i] !== null && row[i] !== undefined) song[field] = row[i]
  })
  return song
})
const songById = new Map(songs.map(song => [song.id, song]))

function norm(value) {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/&/g, ' and ')
    .replace(/[’‘`´]/g, "'")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
}
const NUM = {
  een: '1', twee: '2', drie: '3', vier: '4', vyf: '5', ses: '6', sewe: '7', agt: '8', nege: '9', tien: '10',
  one: '1', two: '2', three: '3', four: '4', five: '5', six: '6', seven: '7', eight: '8', nine: '9', ten: '10',
  eleven: '11', twelve: '12', thirteen: '13', fourteen: '14', fifteen: '15', sixteen: '16', seventeen: '17',
  eighteen: '18', nineteen: '19', twenty: '20', thirty: '30', forty: '40', fifty: '50',
}
function toks(value) {
  return norm(value).split(' ').filter(Boolean).map(t => NUM[t] || t)
}
const compact = value => norm(value).replace(/ /g, '')
const escapeRe = value => String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

function primaryArtist(artist) {
  return String(artist || '').split(/\s+(?:&|and|feat\.?|ft\.?|with|x)\s+|,\s*/i)[0].trim()
}

/** Verwyder edition- en weergawe-agtervoegsels soos (Remastered), [Single Version], ens. */
function baseTitle(title) {
  return String(title || '')
    .replace(/\s*[\(\[][^\)\]]*[\)\]]/g, ' ')
    .replace(/\s*-\s*(?:remaster(?:ed)?|single version|album version|original version|radio edit)\s*$/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

function cleanVideoTitle(title, song) {
  let t = String(title || '')
  const artists = [song.artist, primaryArtist(song.artist)].filter(Boolean).map(escapeRe)
  for (const artist of artists) {
    t = t.replace(new RegExp('^\\s*' + artist + '\\s*[-–—:]\\s*', 'i'), '')
    t = t.replace(new RegExp('^\\s*' + artist + '\\s+', 'i'), '')
  }
  return t.trim()
}

const BAD = /\b(cover|singing along|karaoke|tribute|made famous|originally performed|backing track|lullaby|rockabye|8-?bit|ringtone|in the style of|workout|fitness|reaction|parody|mashup|sped up|speed up|slowed|reverb|nightcore|8d audio|1 hour|10 hours|tutorial|piano cover|guitar cover|ai cover|type beat|beat remake|a ?capp?ella|dj mix|mega ?mix|playlist|unofficial|commentary|story behind|behind the scenes|making of|trailer|teaser|preview|rehearsal|translation|tradu[cç][aã]o|sings|performs|performance|debut|available now|out now|officially released|#newmusic|#newtrack|track preview|snippet)\b/i
const VERSION = /\b(live|acoustic|unplugged|remix|instrumental|sessions?)\b/i
const LIVE_MARKER = /\b(live|concert|festival|unplugged|session|sessions|soundcheck|tour|opening act|all access|arena|stadium|theatre|theater|air london|nashville \d{4})\b|(?:^|\s)\d{1,2}[-/]\d{1,2}[-/]\d{2,4}(?:$|\s)/i

/** Kyk of 'n merker in die liedjie se eie titel voorkom (bv. "Cover Me Up"). */
function markerInSong(song, marker) {
  return norm(song.title).includes(norm(marker))
}

/** Het die kanaal of titel die kunstenaar as 'n aaneenlopende woordgroep? */
function hasPhrase(tokens, phrase) {
  if (!phrase.length || phrase.length > tokens.length) return false
  for (let i = 0; i <= tokens.length - phrase.length; i += 1) {
    let ok = true
    for (let j = 0; j < phrase.length; j += 1) {
      if (tokens[i + j] !== phrase[j]) { ok = false; break }
    }
    if (ok) return true
  }
  return false
}

/** Kyk net na weergawe-merkers in hakies of ná 'n streep, nie woorde in die titel self nie. */
function versionOf(title) {
  const text = String(title || '')
  const extras = (text.match(/[\(\[][^\)\]]*[\)\]]/g) || []).join(' ')
  const fromExtras = extras.match(VERSION)
  if (fromExtras) return fromExtras[1].toLowerCase()
  const tail = text.match(/\s[-–—]\s*([^-–—]+)$/)
  if (tail) {
    const fromTail = tail[1].match(VERSION)
    if (fromTail) return fromTail[1].toLowerCase()
  }
  return undefined
}
const NOISE = /\b(official|music|video|audio|lyric|lyrics|visualizer|visualiser|hd|4k|hq|remaster|remastered|version|explicit|clean|colour|color|coded|only|with|from|the|a|an|album|single|full|song|original|topic|vevo|mv|m\/v|clip|officiel|video oficial|letra|feat|ft|featuring|premiere|visualizer|visualiser)\b/gi


function levenshtein(a, b) {
  if (!a.length) return b.length
  if (!b.length) return a.length
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i)
  for (let i = 1; i <= a.length; i += 1) {
    const cur = [i]
    for (let j = 1; j <= b.length; j += 1) {
      cur[j] = Math.min(
        prev[j] + 1,
        cur[j - 1] + 1,
        prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1),
      )
    }
    prev = cur
  }
  return prev[b.length]
}

function compactTokens(text) {
  return toks(String(text || '').replace(NOISE, ' ')).join('')
}

/** Vergelyk die liedjie se titel met die skoon titel van die video. */
function titleSimilarity(song, rawTitle) {
  const wants = [...new Set([
    compactTokens(song.title),
    compactTokens(baseTitle(song.title)),
  ].filter(Boolean))]
  if (!wants.length) return 0
  const want = wants[0]
  const stripParen = text => String(text).replace(/\([^)]*\)|\[[^\]]*\]/g, ' ')
  const parenTexts = text => (String(text).match(/\([^)]*\)|\[[^\]]*\]/g) || [])
    .map(x => x.slice(1, -1))
  const stripFeat = text => String(text).replace(/\b(?:feat\.?|ft\.?|featuring)\b.*$/i, ' ')
  const stripPipe = text => String(text).replace(/\s*[|/]\s*.*$/, ' ')
  const artistNames = [...new Set([
    song.artist,
    primaryArtist(song.artist),
    ...String(song.artist || '').split(/\s*(?:&|,|\bfeat\.?|\bft\.?|\bwith\b|\band\b)\s*/i),
  ].map(x => String(x || '').trim()).filter(x => x.length > 1))]
    .sort((a, b) => b.length - a.length)
  const stripArtist = text => {
    let out = String(text || '')
    for (const artist of artistNames) {
      const pattern = artist.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s+')
      out = out.replace(new RegExp('(^|[\\s,;])' + pattern + '(?=$|[\\s,;!?])', 'gi'), ' ')
    }
    return out
  }
  const addVariants = (set, text) => {
    if (!text) return
    for (const base of [
      text,
      stripArtist(text),
      stripParen(text),
      stripParen(stripArtist(text)),
      stripFeat(text),
      stripFeat(stripParen(text)),
      stripFeat(stripParen(stripArtist(text))),
      stripPipe(text),
      stripPipe(stripFeat(stripParen(stripArtist(text)))),
    ]) {
      if (base) set.add(base)
    }
    for (const inner of parenTexts(text)) set.add(inner)
  }
  const base = cleanVideoTitle(rawTitle, song)
  const texts = new Set()
  addVariants(texts, rawTitle)
  addVariants(texts, base)
  // "Artiest - Titel" sowel as "Titel - Artiest", en titels met streepies,
  // kommas of dubbele punte.
  for (const source of [String(rawTitle), base]) {
    for (const part of source.split(/\s+[-–—]\s*|\s*[-–—]\s+|\s*[,:|]\s*/)) {
      if (part && part.length >= 2) addVariants(texts, part)
    }
  }
  const artistOnly = new Set([
    compact(primaryArtist(song.artist)),
    compact(song.artist),
  ].filter(Boolean))
  const gotSet = new Set()
  for (const text of texts) {
    const got = compactTokens(text)
    if (got) {
      if (artistOnly.has(got) && !wants.includes(got)) continue
      gotSet.add(got)
      const noYear = got.replace(/(?:19|20)\d{2}/g, '')
      if (noYear && noYear !== got) gotSet.add(noYear)
      for (const article of ['die', 'the']) {
        if (got.startsWith(article) && got.length > article.length) gotSet.add(got.slice(article.length))
      }
    }
  }
  let best = 0
  for (const got of gotSet) {
    for (const w of wants) {
      if (got === w) return 1
      const sim = 1 - levenshtein(w, got) / Math.max(w.length, got.length)
      if (sim > best) best = sim
    }
  }
  return best
}

function scoreVideo(song, video) {
  const rawTitle = video.title || ''
  const channel = video.channel || ''
  const badMatch = rawTitle.match(BAD)
  if (badMatch && !markerInSong(song, badMatch[0])) return -1
  if (LIVE_MARKER.test(rawTitle) && !LIVE_MARKER.test(song.title)) return -1
  const wantVersion = versionOf(song.title)
  const hasVersion = versionOf(rawTitle)
  if (wantVersion) {
    if (!hasVersion) return -1
    if (hasVersion !== wantVersion && !(wantVersion === 'acoustic' && hasVersion === 'live')) return -1
  } else if (hasVersion) {
    return -1
  }

  const st = toks(baseTitle(song.title))
  if (!st.length) return -1
  const cleaned = cleanVideoTitle(rawTitle, song)
  const vtAll = toks(rawTitle)
  const vt = toks(cleaned.replace(NOISE, ' '))
  const matchCount = arr => st.filter(t => arr.includes(t)).length
  let matched = Math.max(matchCount(vt), matchCount(vtAll))
  const dash = cleaned.indexOf(' - ')
  if (dash > 0) matched = Math.max(matched, matchCount(toks(cleaned.slice(dash + 3).replace(NOISE, ' '))))
  const cleanedCoreCompact = compact(cleaned.replace(NOISE, ' '))
  const baseCompact = compact(baseTitle(song.title))
  const sameCompactTitle = Boolean(baseCompact) && cleanedCoreCompact === baseCompact
  const coverage = sameCompactTitle ? 1 : matched / st.length
  if (coverage < 0.75) return -1
  const titleSim = titleSimilarity(song, rawTitle)
  if (titleSim < 0.8) return -1

  const primTokens = toks(primaryArtist(song.artist))
  const fullTokens = toks(song.artist)
  const primCompact = compact(primaryArtist(song.artist))
  const fullCompact = compact(song.artist)
  const channelCompact = compact(channel)
  const channelTokens = toks(channel)
  const titleTokens = toks(rawTitle)
  // Kanaalname is dikwels aaneenlopend ("GeorgeJonesOfficial", "patgreen").
  const artistInChannel = hasPhrase(channelTokens, primTokens)
    || hasPhrase(channelTokens, fullTokens)
    || (primCompact.length > 1 && channelCompact.includes(primCompact))
    || (fullCompact.length > 1 && channelCompact.includes(fullCompact))
  // In titels vereis ons 'n egte woordgroep, sodat "@eastoncorbin" nie tel nie.
  const artistInTitle = hasPhrase(titleTokens, primTokens) || hasPhrase(titleTokens, fullTokens)
  let artistLoose = false
  if (!(artistInChannel || artistInTitle)) {
    // iTunes name versions ("Monique Steyn") versus YouTube-kanaalname ("Monique").
    const artistTokens = primTokens.filter(t => t.length > 2 && !['the', 'and', 'van', 'der', 'die', 'with'].includes(t))
    const haystack = new Set(toks(`${channel} ${rawTitle}`))
    const hits = artistTokens.filter(t => haystack.has(t))
    const enough = artistTokens.length
      ? (hits.length === artistTokens.length || hits.length >= 2 || (hits.length === 1 && hits[0].length >= 6))
      : false
    if (!enough) return -1
    artistLoose = true
  }

  let score = coverage * 65
  if (artistInChannel) score += 22
  else if (artistInTitle) score += 16
  else score += 10
  const isTopic = /-\s*topic$/i.test(channel.trim())
  const isVevo = /vevo$/i.test(channel.trim())
  if (isTopic) score += 18
  if (isVevo) score += 5
  if (artistLoose) score -= 6
  if (/official audio/i.test(rawTitle)) score += 12
  else if (/official (music )?video/i.test(rawTitle)) score += 5
  else if (/\baudio\b/i.test(rawTitle)) score += 7
  else if (/official/i.test(rawTitle)) score += 4
  if (/\blyrics?\b/i.test(rawTitle)) score -= 3
  if (/\b(live|acoustic|unplugged|remix|instrumental|cover|karaoke)\b/i.test(rawTitle)) score -= 8
  if (compact(cleaned) === compact(baseTitle(song.title))) score += 6
  if (video.len) {
    const parts = String(video.len).split(':').map(Number)
    if (parts.every(Number.isFinite)) {
      const secs = parts.length === 3 ? parts[0] * 3600 + parts[1] * 60 + parts[2] : parts[0] * 60 + (parts[1] || 0)
      if (secs < 90 && !(artistInChannel || isTopic || isVevo)) return -1
      if (secs < 40) score -= 50
      else if (secs < 75) score -= 25
      else if (secs < 95) score -= 8
      else if (secs > 900) score -= 30
      else if (secs > 600) score -= 15
      else if (secs > 480) score -= 8
    }
  }
  return score
}

/* ── YouTube InnerTube search (liggewig, stroom-ontleding) ── */
const searchPage = await (await fetch('https://www.youtube.com/results?search_query=music', {
  headers: {
    'user-agent': 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
    'accept-language': 'en-US,en;q=0.9',
  },
  signal: AbortSignal.timeout(20000),
})).text()
const apiKey = (searchPage.match(/"INNERTUBE_API_KEY":"([^"]+)/) || [])[1]
let clientVersion = (searchPage.match(/"INNERTUBE_CONTEXT_CLIENT_VERSION":"([^"]+)/) || [])[1] || '2.20261222.00.00'
let visitorData = (searchPage.match(/"VISITOR_DATA":"([^"]+)/) || [])[1] || ''
if (!apiKey) {
  console.error('Kon nie YouTube se InnerTube-sleutel kry nie.')
  process.exit(1)
}

function extractRenderers(text) {
  const out = []
  const needle = '"videoRenderer":'
  let from = 0
  while (true) {
    const idx = text.indexOf(needle, from)
    if (idx < 0) break
    let i = idx + needle.length
    while (i < text.length && text[i] !== '{') i += 1
    if (i >= text.length) break
    const start = i
    let depth = 0
    let inStr = false
    let escaped = false
    let end = -1
    for (let j = start; j < text.length; j += 1) {
      const c = text[j]
      if (inStr) {
        if (escaped) escaped = false
        else if (c === '\\') escaped = true
        else if (c === '"') inStr = false
      } else if (c === '"') inStr = true
      else if (c === '{') depth += 1
      else if (c === '}') {
        depth -= 1
        if (depth === 0) {
          end = j
          break
        }
      }
    }
    if (end < 0) break
    try {
      out.push(JSON.parse(text.slice(start, end + 1)))
    } catch { /* onvolledige brok */ }
    from = end + 1
  }
  return out
}

function parseRenderer(r) {
  return {
    id: r.videoId,
    title: r.title?.runs?.map(x => x.text).join('') || r.title?.simpleText || '',
    channel: r.ownerText?.runs?.[0]?.text || r.longBylineText?.runs?.[0]?.text || '',
    len: r.lengthText?.simpleText || '',
  }
}

let lastRequestAt = 0
async function requestSearch(query) {
  const body = {
    context: { client: { clientName: 'WEB', clientVersion, hl: 'en', gl: 'US', visitorData } },
    query,
    params: 'EgIQAQ%3D%3D',
  }
  const r = await fetch('https://www.youtube.com/youtubei/v1/search?key=' + apiKey + '&prettyPrint=false', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'user-agent': 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
      cookie: 'CONSENT=YES+1; SOCS=CAI',
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(15000),
  })
  if (!r.ok) throw new Error('HTTP ' + r.status)
  const reader = r.body.getReader()
  const decoder = new TextDecoder()
  let text = ''
  let rendered = []
  try {
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      text += decoder.decode(value, { stream: true })
      rendered = extractRenderers(text)
      if (rendered.length >= 9) {
        await reader.cancel().catch(() => {})
        break
      }
    }
  } catch { /* gebruik wat ons het */ }
  return rendered.map(parseRenderer)
}

async function searchVideos(query, need = 8) {
  let lastError
  let best = []
  for (let attempt = 0; attempt < 4; attempt += 1) {
    if (attempt > 0) await new Promise(resolve => setTimeout(resolve, 700 * attempt))
    try {
      const vids = await requestSearch(query)
      if (vids.length > best.length) best = vids
      if (vids.length >= Math.min(need, 3)) return vids
    } catch (err) {
      lastError = err
    }
  }
  if (!best.length && lastError) throw lastError
  return best
}

async function mapSong(song) {
  const titleBase = baseTitle(song.title) || song.title
  const primary = primaryArtist(song.artist)
  const version = versionOf(song.title)
  const queries = [...new Set([
    ...(version ? [`${song.artist} ${titleBase} ${version}`, `${song.artist} ${song.title}`] : [`${song.artist} ${titleBase}`]),
    `"${primary}" "${titleBase}" official audio`,
    `"${song.artist}" "${titleBase}"`,
    `${titleBase} ${song.artist} official`,
    `${primary} ${titleBase} topic`,
    `${song.artist} ${song.title}`,
  ])]
  let bestOverall = null
  for (const query of queries) {
    let vids = []
    try {
      vids = await searchVideos(query, 8)
    } catch (err) {
      if (!bestOverall) continue
    }
    const scored = vids
      .map(video => ({ video, score: scoreVideo(song, video) }))
      .filter(item => item.score >= 0)
      .sort((a, b) => b.score - a.score)
    if (scored.length) {
      if (!bestOverall || scored[0].score > bestOverall.score) bestOverall = scored[0]
      if (bestOverall.score >= MIN_SCORE + 8) break
    }
  }
  if (!bestOverall || bestOverall.score < MIN_SCORE) return { id: song.id, error: 'NO_MATCH' }
  return {
    id: song.id,
    videoId: bestOverall.video.id,
    title: bestOverall.video.title,
    channel: bestOverall.video.channel,
    length: bestOverall.video.len,
    score: Math.round(bestOverall.score * 10) / 10,
    query: `${song.artist} ${titleBase}`,
  }
}

/* ── Cache en uitvoer ── */
const existingMap = existsSync(MAP_FILE) ? JSON.parse(readFileSync(MAP_FILE, 'utf8')) : {}
const cache = new Map()
if (existsSync(CACHE_FILE)) {
  for (const line of readFileSync(CACHE_FILE, 'utf8').split('\n')) {
    if (!line.trim()) continue
    try {
      const item = JSON.parse(line)
      if (item && item.id) cache.set(item.id, item)
    } catch { /* ignore */ }
  }
}
if (!REFRESH) {
  for (const [id, entry] of Object.entries(existingMap)) {
    const videoId = typeof entry === 'string' ? entry : entry.videoId
    if (videoId && !cache.has(id)) cache.set(id, { id, videoId, ...(typeof entry === 'object' ? entry : {}) })
  }
}

// Herkeur bestaande koppelings met die huidige reëls; slegte koppelings word
// weer vir soektogte in die wagtou gesit.
for (const [id, item] of [...cache]) {
  const song = songById.get(id)
  if (!song || !item.videoId) continue
  const score = scoreVideo(song, { title: item.title, channel: item.channel, len: item.length })
  if (score < MIN_SCORE) {
    cache.delete(id)
  } else {
    item.score = Math.round(score * 10) / 10
  }
}

let pending = songs.filter(song => {
  const cached = cache.get(song.id)
  return !cached || !cached.videoId
})
if (LIMIT) pending = pending.slice(0, LIMIT)
console.log(`Liedjies: ${songs.length}, gekoppel: ${songs.length - pending.length}, oor: ${pending.length} (parallel: ${CONCURRENCY})`)

if (pending.length) {
  let cursor = 0
  let done = 0
  const startedAt = Date.now()
  let writeQueue = []
  let flushing = null
  const flush = () => {
    if (flushing) return flushing
    flushing = (async () => {
      while (writeQueue.length) {
        const chunk = writeQueue.splice(0, 100).map(x => JSON.stringify(x) + '\n').join('')
        appendFileSync(CACHE_FILE, chunk)
      }
    })().finally(() => { flushing = null })
    return flushing
  }
  const workers = Array.from({ length: CONCURRENCY }, async () => {
    while (cursor < pending.length) {
      const song = pending[cursor]
      cursor += 1
      let result
      try {
        result = await mapSong(song)
      } catch (err) {
        result = { id: song.id, error: err.message || 'ERROR' }
      }
      cache.set(song.id, result)
      writeQueue.push(result)
      if (writeQueue.length >= 100) await flush()
      done += 1
      if (done % 100 === 0) {
        const secs = ((Date.now() - startedAt) / 1000).toFixed(0)
        console.log(`  ${done}/${pending.length} (${secs}s)`)
      }
    }
  })
  await Promise.all(workers)
  await flush()
  console.log(`Klaar met soek in ${((Date.now() - startedAt) / 1000).toFixed(0)}s`)
}

/* Skryf die finale koppelkaart (slegs liedjies wat tans in data.js is). */
const out = {}
for (const song of songs) {
  const cached = cache.get(song.id)
  if (cached?.videoId) {
    out[song.id] = {
      videoId: cached.videoId,
      title: cached.title,
      channel: cached.channel,
      length: cached.length,
      score: cached.score,
      query: cached.query,
    }
  }
}
writeFileSync(MAP_FILE, JSON.stringify(out, null, 2) + '\n')
const mapped = Object.keys(out).length
console.log(`Gekoppel: ${mapped}/${songs.length} → ${MAP_FILE}`)
if (mapped < songs.length) {
  const missing = songs.filter(song => !out[song.id])
  console.log('Ongematch (eerste 30):')
  for (const song of missing.slice(0, 30)) console.log(` - ${song.id}: ${song.title} — ${song.artist}`)
}
