import assert from "node:assert/strict"
import test from "node:test"
import {
  applyExpJapaneseMirrors,
  getExpJapaneseMirrorIds,
  useExpJapaneseCovers,
} from "./exp-jpn-mirrors.mjs"

const jpnSong = (id, overrides = {}) => ({
  id,
  catname: "VARIETY",
  newflag: "0",
  title: `Song ${id}`,
  reading: "",
  artist: "Artist",
  lev_bas: "3",
  lev_adv: "6",
  lev_exp: "10",
  lev_mas: "13",
  lev_ult: "",
  we_kanji: "",
  we_star: "",
  image: `images/jpn/${id}.jpg`,
  world_end: [],
  level_updated_at: {
    lev_bas: Date.parse("2026-08-06T02:00:00.000Z"),
    lev_adv: Date.parse("2026-08-06T02:00:00.000Z"),
    lev_exp: Date.parse("2026-08-06T02:00:00.000Z"),
    lev_mas: Date.parse("2026-08-06T02:00:00.000Z"),
  },
  added_at: Date.parse("2026-08-06T02:00:00.000Z"),
  ...overrides,
})

test("mirror the specified Japanese releases to EXP with international release dates", () => {
  const japaneseCatalog = [...getExpJapaneseMirrorIds()].map((id) =>
    jpnSong(id, {
      ...(id === "3040"
        ? {
            level_updated_at: {
              lev_bas: Date.parse("2026-08-06T02:00:00.000Z"),
              lev_adv: Date.parse("2026-08-06T02:00:00.000Z"),
              lev_exp: Date.parse("2026-08-06T02:00:00.000Z"),
              lev_mas: Date.parse("2026-12-10T02:00:00.000Z"),
            },
          }
        : {}),
    }),
  )
  const expCatalog = []

  const coverPaths = applyExpJapaneseMirrors(expCatalog, japaneseCatalog)
  const dec3Song = expCatalog.find((song) => song.id === "3038")
  const dec10Song = expCatalog.find((song) => song.id === "3060")
  const updatedChartSong = expCatalog.find((song) => song.id === "3040")

  assert.equal(dec3Song.added_at, Date.parse("2026-12-03T02:00:00.000Z"))
  assert.equal(dec10Song.added_at, Date.parse("2026-12-10T02:00:00.000Z"))
  assert.equal(dec3Song.level_updated_at.lev_bas, Date.parse("2026-12-03T02:00:00.000Z"))
  assert.equal(updatedChartSong.level_updated_at.lev_mas, Date.parse("2026-12-10T02:00:00.000Z"))
  assert.equal(dec3Song.image, "3038.jpg")

  const coverStats = { songImages: [] }
  useExpJapaneseCovers(expCatalog, coverPaths, coverStats)
  assert.equal(dec3Song.image, "images/jpn/3038.jpg")
  assert.equal(coverStats.songImages[0].image, "3031.jpg")
})

test("reuse an existing EXP row and reject missing Japanese source content", () => {
  const firstJpnSong = jpnSong("3031")
  const existing = { ...firstJpnSong, image: "exp-cover.jpg", artist: "EXP artist" }
  const expCatalog = [existing]
  const japaneseCatalog = [...getExpJapaneseMirrorIds()].map((id) => jpnSong(id))

  applyExpJapaneseMirrors(expCatalog, japaneseCatalog)
  assert.equal(expCatalog.length, getExpJapaneseMirrorIds().size)
  assert.equal(existing.image, "3031.jpg")
  assert.equal(existing.artist, "EXP artist")
  assert.throws(
    () => applyExpJapaneseMirrors([], japaneseCatalog.slice(1)),
    /JPN 曲库缺少需镜像到 EXP 的曲目 ID/,
  )
})

test("the mirror set excludes the already-updated Blue Archive and Milky Subway releases", () => {
  assert.equal(getExpJapaneseMirrorIds().has("3041"), false)
  assert.equal(getExpJapaneseMirrorIds().has("3042"), false)
  assert.equal(getExpJapaneseMirrorIds().has("3035"), false)
})
