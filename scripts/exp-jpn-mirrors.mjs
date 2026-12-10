import { normalizeTitle } from "./catalog-assets.mjs"

const DECEMBER_3 = Date.parse("2026-12-03T02:00:00.000Z")
const DECEMBER_10 = Date.parse("2026-12-10T02:00:00.000Z")

const MIRRORED_RELEASES = new Map([
  ["3031", DECEMBER_3],
  ["3032", DECEMBER_3],
  ["3033", DECEMBER_3],
  ["3034", DECEMBER_3],
  ["3036", DECEMBER_3],
  ["3037", DECEMBER_3],
  ["3038", DECEMBER_3],
  ["3040", DECEMBER_3],
  ["3056", DECEMBER_10],
  ["3060", DECEMBER_10],
  ["3061", DECEMBER_10],
  ["3063", DECEMBER_10],
])

const LEVEL_KEYS = ["lev_bas", "lev_adv", "lev_exp", "lev_mas", "lev_ult"]

function mirrorLevelDates(song, releaseDate) {
  const levelUpdatedAt = {}
  for (const key of LEVEL_KEYS) {
    if (!song[key]) continue
    levelUpdatedAt[key] = Math.max(releaseDate, song.level_updated_at?.[key] ?? releaseDate)
  }
  for (const chart of song.world_end ?? []) {
    const key = `we:${chart.kanji}|${chart.star}`
    levelUpdatedAt[key] = Math.max(releaseDate, song.level_updated_at?.[key] ?? releaseDate)
  }
  return levelUpdatedAt
}

function japaneseCoverPath(song) {
  if (typeof song.image !== "string" || !/^images\/jpn\/[\w.-]+$/.test(song.image)) {
    throw new Error(`JPN 曲目 ${song.id} 的封面路径格式异常`)
  }
  return song.image
}

export function applyExpJapaneseMirrors(expCatalog, japaneseCatalog) {
  const japaneseById = new Map(japaneseCatalog.map((song) => [String(song.id), song]))
  const expById = new Map(expCatalog.map((song) => [String(song.id), song]))
  const coverPaths = new Map()

  for (const [id, releaseDate] of MIRRORED_RELEASES) {
    const japaneseSong = japaneseById.get(id)
    if (!japaneseSong) {
      throw new Error(`JPN 曲库缺少需镜像到 EXP 的曲目 ID ${id}`)
    }

    const coverPath = japaneseCoverPath(japaneseSong)
    coverPaths.set(id, coverPath)
    const existing = expById.get(id)
    if (existing) {
      existing.image = coverPath.slice("images/jpn/".length)
      existing.added_at ??= releaseDate
      existing.level_updated_at = {
        ...mirrorLevelDates(japaneseSong, releaseDate),
        ...existing.level_updated_at,
      }
      continue
    }

    const mirroredSong = {
      ...japaneseSong,
      image: coverPath.slice("images/jpn/".length),
      added_at: releaseDate,
      level_updated_at: mirrorLevelDates(japaneseSong, releaseDate),
    }
    expCatalog.push(mirroredSong)
    expById.set(id, mirroredSong)
  }

  return coverPaths
}

export function useExpJapaneseCovers(expCatalog, coverPaths, coverStats) {
  for (const [id, coverPath] of coverPaths) {
    const song = expCatalog.find((entry) => String(entry.id) === id)
    if (!song) throw new Error(`EXP 曲库缺少应镜像的曲目 ID ${id}`)

    song.image = coverPath
    coverStats.songImages.push({
      key: normalizeTitle(song.title),
      image: coverPath.slice("images/jpn/".length),
    })
  }
}

export function getExpJapaneseMirrorIds() {
  return new Set(MIRRORED_RELEASES.keys())
}
