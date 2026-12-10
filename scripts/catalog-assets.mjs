import { createHash } from "node:crypto"
import { readFile, readdir, rm } from "node:fs/promises"
import { join } from "node:path"

export function normalizeTitle(title) {
  return title.normalize("NFKC").trim().replace(/\s+/g, "").toLocaleLowerCase()
}

export async function sha256File(filePath) {
  return createHash("sha256")
    .update(await readFile(filePath))
    .digest("hex")
}

export async function deduplicateJpnExpCovers(imageDir, jpnCatalog, expCatalog) {
  const jpnHashToPath = new Map()
  let repointed = 0

  for (const song of jpnCatalog) {
    if (!/^images\/jpn\/[\w.-]+$/.test(song.image)) continue
    const filename = song.image.slice("images/jpn/".length)
    const filePath = join(imageDir, "jpn", filename)
    try {
      const hash = await sha256File(filePath)
      if (!jpnHashToPath.has(hash)) jpnHashToPath.set(hash, song.image)
    } catch (error) {
      if (!error || typeof error !== "object" || !("code" in error) || error.code !== "ENOENT") {
        throw error
      }
    }
  }

  for (const song of expCatalog) {
    if (!/^images\/exp\/[\w.-]+$/.test(song.image)) continue
    const filename = song.image.slice("images/exp/".length)
    const filePath = join(imageDir, "exp", filename)
    try {
      const hash = await sha256File(filePath)
      const jpnPath = jpnHashToPath.get(hash)
      if (jpnPath) {
        song.image = jpnPath
        repointed += 1
      }
    } catch (error) {
      if (!error || typeof error !== "object" || !("code" in error) || error.code !== "ENOENT") {
        throw error
      }
    }
  }

  const activeExpHashes = new Set()
  for (const song of expCatalog) {
    if (!/^images\/exp\/[\w.-]+$/.test(song.image)) continue
    activeExpHashes.add(song.image.slice("images/exp/".length))
  }

  let removed = 0
  let expFiles
  try {
    expFiles = await readdir(join(imageDir, "exp"))
  } catch (error) {
    if (error && typeof error === "object" && "code" in error && error.code === "ENOENT") {
      return { removed, repointed }
    }
    throw error
  }

  for (const filename of expFiles) {
    if (activeExpHashes.has(filename)) continue
    await rm(join(imageDir, "exp", filename), { force: true })
    removed += 1
  }

  return { removed, repointed }
}

export function getSupersededCoverHashes(region, previousCatalog, currentSongImages) {
  const currentSongs = new Map(currentSongImages.map(({ key, image }) => [key, image]))
  const currentHashes = new Set(currentSongImages.map(({ image }) => image))
  const oldHashes = new Set()
  const deletedSongHashes = new Set()
  const imagePrefix = `images/${region}/`

  for (const song of previousCatalog) {
    const previousImage = song.image
    const currentImage = currentSongs.get(normalizeTitle(song.title))
    if (!previousImage.startsWith(imagePrefix)) continue

    const oldHash = previousImage.slice(imagePrefix.length)
    if (!/^[\w.-]+$/.test(oldHash) || oldHash === "." || oldHash === "..") continue

    if (!currentImage) {
      deletedSongHashes.add(oldHash)
      continue
    }
    if (oldHash === currentImage || currentHashes.has(oldHash)) {
      continue
    }

    oldHashes.add(oldHash)
  }

  return new Set([...oldHashes].filter((image) => !deletedSongHashes.has(image)))
}
