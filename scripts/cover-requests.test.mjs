import assert from "node:assert/strict"
import test from "node:test"
import { createCoverRequestUrl, parseCoverImageReference } from "./cover-requests.mjs"

test("parse cover filenames and retain source query parameters", () => {
  assert.deepEqual(parseCoverImageReference("cover-01.jpg?size=large&token=a%2Fb"), {
    filename: "cover-01.jpg",
    query: "?size=large&token=a%2Fb",
  })
  assert.deepEqual(parseCoverImageReference("cover-01.jpg"), {
    filename: "cover-01.jpg",
    query: "",
  })
})

test("reject unsafe cover paths and fragments", () => {
  assert.equal(parseCoverImageReference("../cover.jpg?size=large"), null)
  assert.equal(parseCoverImageReference("cover.jpg#fragment"), null)
  assert.equal(parseCoverImageReference(""), null)
})

test("build cover request URLs with original query parameters", () => {
  const url = createCoverRequestUrl(
    "https://example.com/mobile/img/",
    "cover-01.jpg?size=large&token=a%2Fb",
  )

  assert.equal(url.href, "https://example.com/mobile/img/cover-01.jpg?size=large&token=a%2Fb")
})
