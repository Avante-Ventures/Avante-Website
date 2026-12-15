// Writes the home page for /en, /pt and /es as a standalone static page.
//
// The home page is not rendered by the React app. It is one hand-written HTML
// file, home/template.html, with its own CSS and vanilla JavaScript, and its
// media in public/home/. This script runs after the prerender and replaces
// dist/<locale>/index.html, the file Vercel serves at /<locale>, with that page.
//
// What it takes from the prerendered React home, so SEO and analytics stay in
// one place: the <html lang>, the title, every meta tag, canonical and hreflang
// links, icons, the JSON-LD blocks, Google Analytics and the Vercel scripts.
// What it leaves out: the app's JavaScript bundle and its stylesheet.
//
// Copy: the template is English. Portuguese and Spanish come from
// home/strings.mjs. A translation key that no longer matches the template stops
// the build, and so does a prerendered page without its SEO tags, so a broken
// home page fails the deploy instead of going live.
//
// Local run against another folder: HOME_DIST=/path/to/dist node scripts/build-home.mjs

import { readFile, writeFile } from 'node:fs/promises'
import { resolve, dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { STRINGS } from '../home/strings.mjs'

const __dirname = dirname(fileURLToPath(import.meta.url))
const ROOT = resolve(__dirname, '..')
const DIST = process.env.HOME_DIST ? resolve(process.env.HOME_DIST) : join(ROOT, 'dist')
const LOCALES = ['en', 'pt', 'es']

const escapeRegExp = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

// Keeps the tags that describe the page and drops the ones that load the app.
function seoTagsFrom(prerendered, locale) {
  const start = prerendered.indexOf('<head')
  const end = prerendered.indexOf('</head>')
  if (start < 0 || end < 0) throw new Error(`build-home: ${locale}: the prerendered page has no <head>`)
  const head = prerendered.slice(start, end)

  const kept = []
  const tag = /<title[^>]*>[\s\S]*?<\/title>|<meta\b[^>]*>|<link\b[^>]*>|<script\b[^>]*>[\s\S]*?<\/script>/gi
  const linkRels = new Set(['canonical', 'alternate', 'icon', 'apple-touch-icon', 'manifest'])
  for (const [text] of head.matchAll(tag)) {
    if (/^<meta/i.test(text)) {
      if (/\bcharset=|name="viewport"/i.test(text)) continue // the template has its own
      kept.push(text)
    } else if (/^<link/i.test(text)) {
      const rel = (text.match(/\brel="([^"]*)"/i) || [])[1] || ''
      if (linkRels.has(rel)) kept.push(text)
    } else if (/^<script/i.test(text)) {
      const open = text.slice(0, text.indexOf('>') + 1)
      if (/type="module"/i.test(open) || /src="\/assets\//i.test(open)) continue // the React bundle
      if (text.includes('fonts.googleapis.com/css2')) continue // the template links its fonts directly
      kept.push(text)
    } else {
      kept.push(text) // <title>
    }
  }

  const seo = kept.join('\n')
  const missing = [
    ['a title', /<title[^>]*>[^<]+<\/title>/i],
    ['a description', /<meta[^>]+name="description"/i],
    ['a canonical link', /<link[^>]+rel="canonical"/i],
    ['hreflang links', /<link[^>]+hreflang="x-default"/i],
  ].filter(([, pattern]) => !pattern.test(seo)).map(([name]) => name)
  if (missing.length) throw new Error(`build-home: ${locale}: the prerendered home has no ${missing.join(', ')}`)
  return seo
}

// Replaces each English text node or alt / aria-label / placeholder value with
// its translation. Whole values only, so "Live" never matches inside a sentence.
function translate(html, strings, locale) {
  const notFound = []
  const keys = Object.keys(strings).sort((a, b) => b.length - a.length)
  for (const english of keys) {
    const translated = strings[english]
    const source = escapeRegExp(english)
    let count = 0
    html = html.replace(new RegExp(`>(\\s*)${source}(\\s*)<`, 'g'), (_, before, after) => {
      count++
      return `>${before}${translated}${after}<`
    })
    html = html.replace(new RegExp(`(\\s(?:alt|aria-label|placeholder)=")${source}"`, 'g'), (_, attribute) => {
      count++
      return `${attribute}${translated}"`
    })
    if (!count) notFound.push(english)
  }
  if (notFound.length) {
    throw new Error(`build-home: ${locale}: ${notFound.length} string(s) in home/strings.mjs are not in home/template.html:\n  ${notFound.join('\n  ')}`)
  }
  return html
}

const template = await readFile(join(ROOT, 'home', 'template.html'), 'utf8')
if (!template.includes('<!--SEO-->')) throw new Error('build-home: home/template.html has no <!--SEO--> marker')

for (const locale of LOCALES) {
  const file = join(DIST, locale, 'index.html')
  const prerendered = await readFile(file, 'utf8').catch(() => {
    throw new Error(`build-home: ${file} does not exist. The prerender has to run first.`)
  })

  const lang = (prerendered.match(/<html[^>]*\blang="([^"]+)"/i) || [])[1]
  if (!lang) throw new Error(`build-home: ${locale}: the prerendered page has no <html lang>`)

  let html = locale === 'en' ? template : translate(template, STRINGS[locale], locale)
  html = html
    .replace('<!--SEO-->', () => seoTagsFrom(prerendered, locale))
    .replaceAll('{{LANG}}', lang)
    .replaceAll('{{L}}', locale)
    .replace(`data-loc="${locale}"`, `data-loc="${locale}" aria-current="page"`)

  const leftover = html.match(/\{\{[A-Z]+\}\}/)
  if (leftover) throw new Error(`build-home: ${locale}: unreplaced placeholder ${leftover[0]}`)

  await writeFile(file, html)
  console.log(`  ✓ home ${file.replace(DIST, 'dist')}  (${(Buffer.byteLength(html) / 1024).toFixed(1)} KB, lang ${lang})`)
}

console.log('✅ Static home written for en, pt, es.')
