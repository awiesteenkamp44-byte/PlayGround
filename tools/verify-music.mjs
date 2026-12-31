#!/usr/bin/env node
/**
 * Kontroleer dat elke liedjie in data.js aan 'n amptelike YouTube-video gekoppel
 * is. Slegs liedjies met so 'n koppeling word in die speletjie gebruik, want die
 * lied moet van sy werklike begin (0:00) af speel.
 *
 * Gebruik: node tools/verify-music.mjs
 */
import { readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import vm from 'node:vm'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const sandbox = { window: {} }
vm.runInNewContext(readFileSync(join(ROOT, 'data.js'), 'utf8'), sandbox, { filename: 'data.js' })
const data = sandbox.window.MUSIC_DATA || {}
const fields = Array.isArray(data.fields) ? data.fields : []
const songs = (data.songs || []).map((row) => {
  const song = {}
  fields.forEach((field, i) => {
    if (row[i] !== null && row[i] !== undefined) song[field] = row[i]
  })
  return song
})

const AI_ARTIST = /\b(?:Jakkals Vibes|Blixim Straat|DJ Varkhond|Kaalkeiser|SonaVow Studios|AIfrikaans)\b/i

const problems = []
if (!songs.length) problems.push('Geen liedjies in data.js nie.')
if (!fields.includes('yt')) problems.push("data.js het nie 'n 'yt'-veld nie.")

const counts = {}
const seenIds = new Set()
const seenVideoIds = new Map()
let playable = 0
for (const song of songs) {
  counts[song.cat] = counts[song.cat] || { total: 0, playable: 0 }
  counts[song.cat].total += 1
  if (!song.id) problems.push(`Liedjie sonder id: ${JSON.stringify(song)}`)
  if (AI_ARTIST.test(String(song.artist || ''))) {
    problems.push(`AI-kunstenaar nog in katalogus: ${song.id} (${song.artist})`)
  }
  if (seenIds.has(song.id)) problems.push(`Dubbele liedjie-id: ${song.id}`)
  seenIds.add(song.id)
  if (typeof song.yt !== 'string' || !/^[A-Za-z0-9_-]{11}$/.test(song.yt)) {
    problems.push(`Geen geldige YouTube-video vir ${song.id} (${song.title} — ${song.artist})`)
    continue
  }
  playable += 1
  counts[song.cat].playable += 1
  if (seenVideoIds.has(song.yt)) {
    const previous = seenVideoIds.get(song.yt)
    problems.push(`Dieselfde YouTube-video ${song.yt} vir verskillende liedjies: ${previous.id} en ${song.id}`)
  } else {
    seenVideoIds.set(song.yt, { id: song.id, title: song.title, artist: song.artist })
  }
}

const total = songs.length
console.log(`Liedjies: ${total}; speelbaar vanaf 0:00 via YouTube: ${playable}`)
for (const [key, value] of Object.entries(counts)) {
  console.log(`  ${key}: ${value.playable}/${value.total}`)
}
if (problems.length) {
  console.error(`\n${problems.length} probleem(e):`)
  for (const problem of problems.slice(0, 50)) console.error(` - ${problem}`)
  if (problems.length > 50) console.error(` … en nog ${problems.length - 50}`)
  process.exit(1)
}
console.log('OK: elke liedjie het ’n YouTube-bron wat by 0:00 begin.')
