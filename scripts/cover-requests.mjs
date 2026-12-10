export function parseCoverImageReference(value) {
  if (typeof value !== "string") return null

  const queryIndex = value.indexOf("?")
  const filename = queryIndex === -1 ? value : value.slice(0, queryIndex)
  const query = queryIndex === -1 ? "" : value.slice(queryIndex)

  if (
    !/^[\w.-]+$/.test(filename) ||
    filename === "." ||
    filename === ".." ||
    query.includes("#") ||
    [...query].some(
      (character) => character.charCodeAt(0) < 0x20 || character.charCodeAt(0) === 0x7f,
    )
  ) {
    return null
  }

  return { filename, query }
}

export function createCoverRequestUrl(baseUrl, imageReference) {
  const parsed = parseCoverImageReference(imageReference)
  if (!parsed) throw new Error(`无效的封面引用：${imageReference}`)

  return new URL(`${encodeURIComponent(parsed.filename)}${parsed.query}`, baseUrl)
}
