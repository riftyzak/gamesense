// Turns the Vite single-file build (dist/index.html, a full document) into the Artifact page format:
// no doctype/html/head/body wrappers (the publisher adds its own skeleton), <title> first, styles, app root, script.
import { readFileSync, writeFileSync } from 'node:fs'
const html = readFileSync('dist/index.html', 'utf8')
const head = html.match(/<head>([\s\S]*?)<\/head>/i)?.[1] ?? ''
const body = html.match(/<body[^>]*>([\s\S]*?)<\/body>/i)?.[1] ?? ''
const styles = [...head.matchAll(/<style[^>]*>[\s\S]*?<\/style>/gi)].map((m) => m[0])
const scripts = [...head.matchAll(/<script[^>]*>[\s\S]*?<\/script>/gi)].map((m) => m[0].replace(/\scrossorigin(="[^"]*")?/, ''))
const out = [
  '<title>64tick</title>',
  '<style>:root{color-scheme:dark}html,body{height:100%;margin:0;background:#0b0b0b;color:#d4d4d4;overflow:hidden}</style>',
  ...styles,
  body.trim(),
  ...scripts,
].join('\n')
writeFileSync('dist/artifact.html', out)
console.log(`dist/artifact.html ${(out.length / 1024).toFixed(0)} kB, ${styles.length} style blocks, ${scripts.length} scripts`)
