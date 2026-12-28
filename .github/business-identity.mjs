// @portfolio/seo business identity v1. Keep consumer copies identical.
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'

function normalize(value) {
  for (let i = 0; i < 2; i++) {
    value = value.replace(/%([0-9a-f]{2})|\\u([0-9a-f]{4})|&#x([0-9a-f]{1,6});?|&#(\d{1,7});?/gi,
      (_, a, b, c, d) => String.fromCodePoint(Math.min(0x10ffff, d ? Number(d) : parseInt(a || b || c, 16))))
  }
  return value.normalize('NFKC').toLowerCase().replace(/<[^<>]{1,2048}>|&nbsp;/g, ' ')
    .replace(/\p{Cf}/gu, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim()
}

export function violations(text, privateLocations = []) {
  const clean = normalize(text)
  const codes = []
  if (/\b447 *broadway\b/.test(clean) || privateLocations.some(location => {
    const key = normalize(location)
    return key && clean.includes(key)
  })) codes.push('blocked-location')
  if (/\bstreet *address\b/.test(clean) && /street\s*address["']?\s*:|itemprop\s*=\s*["']?streetAddress/i.test(text)) codes.push('street-field')
  return codes
}

export function publicIdentity({ brand, legal }, privateLocations = []) {
  const result = { name: brand }
  if (legal?.verified === true && legal.publish === true) result.legalName = legal.name
  for (const name of Object.values(result)) {
    if (typeof name !== 'string' || !name.trim() || violations(name, privateLocations).length)
      throw Error('Invalid public business name')
  }
  return result
}

export function audit(directory, privateLocations = [], pages = false) {
  let checked = 0
  let rejected = 0
  function walk(dir) {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const path = join(dir, entry.name)
      if (entry.isSymbolicLink()) throw Error('Unexpected symlink')
      if (pages && dir === directory && entry.name === "_worker.js") continue
      if (entry.isDirectory()) walk(path)
      else if (/\.(html?|json(ld)?|xml|txt|md|css|[cm]?js|map|svg|csv|webmanifest|rss|atom)$|^_(headers|redirects)$/i.test(entry.name)) {
        checked++
        if (violations(path + '\n' + readFileSync(path, 'utf8'), privateLocations).length) rejected++
      }
    }
  }
  walk(directory)
  return { checked, rejected }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const extra = JSON.parse(process.env.PRIVATE_LOCATION_DENYLIST ?? '[]')
    if (!Array.isArray(extra) || extra.some(x => typeof x !== 'string' || !normalize(x))) throw Error()
    const { checked, rejected } = audit(process.argv[2] || 'dist', extra, process.argv[3] === '--pages')
    console.log('Business privacy check:', checked, 'files checked,', rejected, 'blocked')
    if (!checked || rejected) process.exitCode = 1
  } catch {
    console.error('Business privacy check incomplete. Check build directory and private configuration.')
    process.exitCode = 1
  }
}
