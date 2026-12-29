import assert from 'node:assert/strict'
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { test } from 'node:test'

const here = dirname(fileURLToPath(import.meta.url))
const root = resolve(here, '../..')
const report = readFileSync(join(root, 'PARITY_AUDIT.md'), 'utf8')
const original = resolve(root, '../debian-source/bsdgames-2.17/trek')

function maskC(source) {
  const literalsAndComments = /\/\*[\s\S]*?\*\/|\/\/[^\n]*|"(?:\\[\s\S]|[^"\\])*"|'(?:\\[\s\S]|[^'\\])*'/g
  return source.replace(literalsAndComments, text => text.replace(/[^\n]/g, ' '))
}

function directSites(source) {
  const calls = /\b(printf|fprintf|fputs|fputc|putchar|putc|puts|perror|err|errx|warn|warnx|getintpar|getfltpar|getynpar|getcodpar|getstrpar)\s*\(/g
  const masked = maskC(source)
  return [...masked.matchAll(calls)].map(match => ({
    name: match[1],
    line: masked.slice(0, match.index).split('\n').length,
  }))
}

test('audit local links and source line anchors resolve', t => {
  let links = 0, anchors = 0
  for (const match of report.matchAll(/\[([^\]]+)\]\(([^)]+)\)/g)) {
    const [, label, target] = match
    if (/^(?:https?:|mailto:|#)/.test(target)) continue
    const [path, anchor] = target.split('#')
    const file = resolve(root, decodeURIComponent(path))
    assert.ok(existsSync(file), `missing target: ${target}`)
    links++
    if (anchor) {
      assert.match(anchor, /^L\d+$/, `unexpected anchor: ${target}`)
      const line = Number(anchor.slice(1))
      assert.ok(statSync(file).isFile(), `not a file: ${target}`)
      assert.ok(line >= 1 && line <= readFileSync(file, 'utf8').split('\n').length, `invalid line: ${target}`)
      const citedLine = label.match(/:(\d+)$/)
      if (citedLine) assert.equal(Number(citedLine[1]), line, `label mismatch: ${target}`)
      anchors++
    }
  }
  t.diagnostic(`${links} local links and ${anchors} line anchors checked`)
})

test('original output-site index includes direct output and prompt sites', t => {
  const start = report.indexOf('### Original output-site cross-check')
  const end = report.indexOf('The five non-`printf` diagnostic sites', start)
  assert.ok(start >= 0 && end > start, 'output-site index is missing')
  const index = new Map()
  for (const match of report.slice(start, end).matchAll(/\| \[([^\]]+\.c)\]\([^)]+\) \| ([^\n|]+) \|/g)) {
    index.set(match[1], new Set([...match[2].matchAll(/\b\d+\b/g)].map(number => Number(number[0]))))
  }
  const prompts = new Set(['getintpar', 'getfltpar', 'getynpar', 'getcodpar', 'getstrpar'])
  let outputSites = 0, promptCandidates = 0
  for (const file of readdirSync(original).filter(name => name.endsWith('.c'))) {
    const source = readFileSync(join(original, file), 'utf8')
    for (const { name, line } of directSites(source)) {
      assert.ok(index.get(file)?.has(line), `unindexed ${name} site: ${file}:${line}`)
      if (prompts.has(name)) promptCandidates++
      else outputSites++
    }
  }
  t.diagnostic(`${outputSites} direct output sites and ${promptCandidates} prompt candidates checked`)
})

test('other named output APIs and output macros are accounted for', t => {
  const alternate = /\b(write|fwrite|vprintf|vfprintf|dprintf|syslog)\s*\(/g
  const outputName = /\b(?:printf|fprintf|fputs|fputc|putchar|putc|puts|perror|err|errx|warn|warnx|write|fwrite|vprintf|vfprintf|dprintf|syslog)\b/
  const sites = []
  for (const file of readdirSync(original).filter(name => name.endsWith('.c') || name.endsWith('.h'))) {
    const masked = maskC(readFileSync(join(original, file), 'utf8'))
    for (const match of masked.matchAll(alternate)) {
      sites.push(`${file}:${masked.slice(0, match.index).split('\n').length}:${match[1]}`)
      assert.match(masked.slice(match.index), /^write\s*\(\s*fd\s*,/, `unexpected output sink: ${file}`)
    }
    for (const line of masked.replace(/\\\n/g, ' ').split('\n')) {
      if (/^\s*#\s*define\b/.test(line)) assert.doesNotMatch(line, outputName, `output macro: ${file}`)
    }
  }
  assert.deepEqual(sites.sort(), ['dumpgame.c:103:write', 'dumpgame.c:105:write', 'dumpgame.c:98:write'])
  assert.match(readFileSync(join(original, 'dumpgame.c'), 'utf8'), /fd\s*=\s*creat\("trek\.dump"/)
  t.diagnostic('Three write calls target the dump file; no listed alternate output calls or output macros')
})

test('output-site detection ignores literals and comments and preserves line numbers', () => {
  const source = [
    '/* printf("not a call");',
    '   getynpar("not a call"); */',
    'const char *s = "warn(\\"not a call\\")"; // printf("not a call")',
    'printf',
    '  ("hello"); getynpar',
    '  ("continue");',
  ].join('\n')
  assert.deepEqual(directSites(source), [
    { name: 'printf', line: 4 },
    { name: 'getynpar', line: 5 },
  ])
})
