import assert from "node:assert/strict"
import test from "node:test"
import { mkdtemp, mkdir, writeFile, readFile, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { deduplicateJpnExpCovers, getSupersededCoverHashes } from "./catalog-assets.mjs"
import { mergeRegionalSongs } from "../src/catalog-merge.mjs"

test("remove old cover hashes only when a current song changes its image", () => {
  const previousCatalog = [
    { title: "Changed song", image: "images/jpn/changed-old.jpg" },
    { title: "Unchanged song", image: "images/jpn/same.jpg" },
    { title: "Deleted song", image: "images/jpn/deleted.jpg" },
    { title: "Shared cover", image: "images/jpn/shared.jpg" },
  ]
  const currentSongImages = [
    { key: "changedsong", image: "new.jpg" },
    { key: "unchangedsong", image: "same.jpg" },
    { key: "sharedcover", image: "new-shared.jpg" },
    { key: "anothersong", image: "shared.jpg" },
  ]

  assert.deepEqual(
    getSupersededCoverHashes("jpn", previousCatalog, currentSongImages),
    new Set(["changed-old.jpg"]),
  )
})

test("preserve an old cover if any song using it was removed", () => {
  const previousCatalog = [
    { title: "Changed song", image: "images/jpn/shared-old.jpg" },
    { title: "Deleted song", image: "images/jpn/shared-old.jpg" },
  ]
  const currentSongImages = [{ key: "changedsong", image: "new.jpg" }]

  assert.deepEqual(getSupersededCoverHashes("jpn", previousCatalog, currentSongImages), new Set())
})

test("merge repeated regional rows and retain unique WORLD'S END charts", () => {
  const merged = mergeRegionalSongs(
    {
      id: "3057",
      image: "cover.jpg",
      levels: {
        lev_bas: "",
        lev_adv: "",
        lev_exp: "",
        lev_mas: "",
        lev_ult: "",
      },
      levelUpdatedAt: { lev_bas: 100 },
      worldEnd: [{ kanji: "避", stars: "7" }],
    },
    {
      id: "",
      image: "",
      levels: {
        lev_bas: "",
        lev_adv: "",
        lev_exp: "",
        lev_mas: "",
        lev_ult: "",
      },
      levelUpdatedAt: { lev_ult: 200, "we:狂|7": 300 },
      worldEnd: [
        { kanji: "狂", stars: "7" },
        { kanji: "避", stars: "7" },
      ],
    },
  )

  assert.equal(merged.id, "3057")
  assert.equal(merged.image, "cover.jpg")
  assert.deepEqual(merged.levelUpdatedAt, {
    lev_bas: 100,
    lev_ult: 200,
    "we:狂|7": 300,
  })
  assert.deepEqual(merged.worldEnd, [
    { kanji: "避", stars: "7" },
    { kanji: "狂", stars: "7" },
  ])
})

test("deduplicate identical JPN/EXP cover bytes and preserve differing EXP covers", async () => {
  const imageDir = await mkdtemp(join(tmpdir(), "chuni-covers-"))
  await mkdir(join(imageDir, "jpn"), { recursive: true })
  await mkdir(join(imageDir, "exp"), { recursive: true })
  await writeFile(join(imageDir, "jpn", "shared.jpg"), "shared-cover")
  await writeFile(join(imageDir, "exp", "shared-exp.jpg"), "shared-cover")
  await writeFile(join(imageDir, "exp", "different-exp.jpg"), "exp-only")

  const jpnCatalog = [{ id: "1", image: "images/jpn/shared.jpg" }]
  const expCatalog = [
    { id: "1", image: "images/exp/shared-exp.jpg" },
    { id: "2", image: "images/exp/different-exp.jpg" },
  ]

  try {
    const result = await deduplicateJpnExpCovers(imageDir, jpnCatalog, expCatalog)
    assert.equal(expCatalog[0].image, "images/jpn/shared.jpg")
    assert.equal(expCatalog[1].image, "images/exp/different-exp.jpg")
    assert.equal(result.repointed, 1)
    assert.equal(result.removed, 1)
    await assert.rejects(() => readFile(join(imageDir, "exp", "shared-exp.jpg")), {
      code: "ENOENT",
    })
    assert.equal(await readFile(join(imageDir, "exp", "different-exp.jpg"), "utf8"), "exp-only")
  } finally {
    await rm(imageDir, { recursive: true, force: true })
  }
})
