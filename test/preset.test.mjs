// DSH fit contract for the preset snapshot and the manifest: the package
// declares its DSH range, the preset carries the same standard rows it was
// synced to, and every user-facing description names the real stage/tool count.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const root = join(here, '..')
const manifest = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'))
const patch = readFileSync(join(root, 'cordis.patch.yml'), 'utf8')
const entry = readFileSync(join(root, 'index.js'), 'utf8')
const readme = readFileSync(join(root, 'README.md'), 'utf8')
const contrib = readFileSync(join(root, 'contrib', 'baotherye__dsh-matt-flow-preset.yml'), 'utf8')

const presetStart = patch.indexOf('- id: preset-matt')
const preset = patch.slice(presetStart)

function entryBlock(id) {
  const marker = `- id: ${id}`
  const start = preset.indexOf(marker)
  assert.notEqual(start, -1, `preset has no ${id} row`)
  const rest = preset.slice(start + marker.length)
  const next = rest.search(/\n {10}- id: /)
  return next === -1 ? rest : rest.slice(0, next)
}

test('the manifest declares DSH >= 0.2.2 and the runtime version matches it', () => {
  assert.equal(manifest.engines?.dsh, '>=0.2.2-0')
  assert.match(manifest.version, /^\d+\.\d+\.\d+$/)
  assert.match(
    entry,
    new RegExp(`const PLUGIN_VERSION = '${manifest.version.replaceAll('.', '\\.')}'`),
    'PLUGIN_VERSION must equal package.json version',
  )
})

test('the preset uses the current subagent and plugin-manager settings', () => {
  assert.doesNotMatch(preset, /modelSelectionSettings/)
  assert.match(preset, /\n\s+modelSelection: true\b/)
  assert.match(preset, /\n\s+modelDiscovery: true\b/)
  assert.match(entryBlock('tool-subagent-control'), /\n\s+interrupt: false\b/)
  assert.match(entryBlock('tool-plugin-manager'), /disabled: !!js "!ctx\.get\('profileContext'\)"/)
})

test('the preset mounts tool-cordis and conditionally mounts the document tool', () => {
  const cordis = entryBlock('tool-cordis')
  assert.match(cordis, /name: '@deepseek-ai\/dsh-tool-cordis'/)

  // The package was renamed from tool-office to tool-document between the
  // versions the engines range accepts. Each row must disable itself when its
  // package is absent, or the whole preset fails to mount on one of them.
  for (const [id, name] of [
    ['tool-document', '@deepseek-ai/dsh-tool-document'],
    ['tool-office', '@deepseek-ai/dsh-tool-office'],
  ]) {
    const block = entryBlock(id)
    assert.match(block, new RegExp(`name: '${name.replaceAll('/', '\\/')}'`))
    assert.match(
      block,
      new RegExp(`disabled: !!js "!ctx\\.get\\('pluginPackages'\\)\\?\\.packageOf\\('${name.replaceAll('/', '\\/')}', baseUrl\\)"`),
      `${id} must depend on its package being present`,
    )
  }
})

test('descriptions say five stages and two tools, matching the implementation', () => {
  assert.match(manifest.description, /五阶段/)
  assert.doesNotMatch(manifest.description, /六阶段/)
  assert.doesNotMatch(patch, /六阶段/)
  assert.doesNotMatch(contrib, /六阶段|six-stage/)
  assert.match(readme, /两个工具/)
  assert.doesNotMatch(readme, /三个工具/)
  assert.match(entry, /five stages/)
  assert.doesNotMatch(entry, /six stages/)
  assert.match(readme, /engines\.dsh/)
})
