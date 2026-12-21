import assert from 'node:assert/strict'
import { after, test, type TestContext } from 'node:test'
import { createCoreExtensions, type ExtensionConfig } from '@alggtta/editor/headless'
import { resolvePlugins } from '@alggtta/editor/plugin'
import { Editor } from '@tiptap/core'
import { undo, redo, undoDepth } from '@tiptap/pm/history'
import Document from '@tiptap/extension-document'
import Paragraph from '@tiptap/extension-paragraph'
import Text from '@tiptap/extension-text'
import { createSandboxSlash } from './sandbox'
import { JSDOM } from 'jsdom'
import {
  applySources, createSourceReviewPlugin, formatSource, getTarget, isTargetCurrent,
} from './index'

const { window } = new JSDOM('<!DOCTYPE html>', { pretendToBeVisual: true })
for (const key of [
  'window', 'document', 'Node', 'Element', 'HTMLElement', 'MutationObserver',
  'getComputedStyle', 'requestAnimationFrame', 'cancelAnimationFrame', 'DOMParser',
] as const) {
  Object.defineProperty(globalThis, key, { configurable: true, value: window[key] })
}
after(() => window.close())

function setup(t: TestContext, content = '<p>본문</p>', config?: ExtensionConfig) {
  const editor = new Editor({ content, extensions: createCoreExtensions(config) })
  t.after(() => editor.destroy())
  return editor
}

const sources = [
  { url: 'https://example.org/article', label: 'example.org', week: '2026-12-07' },
  { url: 'https://example.com/news', label: 'example.com', week: '2026-12-14' },
]

test('the installed slash command only opens review, so cancellation writes nothing', t => {
  let opened: Editor | undefined
  const plugin = createSourceReviewPlugin(editor => { opened = editor })
  const editor = setup(t, '<p>본문</p><p></p>', { plugins: [plugin] })
  editor.commands.setTextSelection(editor.state.doc.content.size - 1)
  const before = editor.state.doc
  const [command] = resolvePlugins([plugin]).slashCommands
  assert.equal(command.title, '출처검수')
  command.command(editor)
  assert.equal(opened, editor)
  assert.equal(getTarget(editor)?.text, '본문')
  assert.equal(editor.state.doc, before)
  assert.equal(undoDepth(editor.state), 0)
})

test('selection changes do not redirect links or replace existing formatting', t => {
  const editor = setup(t, '<p><strong>본문</strong></p><p>다른 문단</p>')
  const target = getTarget(editor)!
  editor.commands.setTextSelection(editor.state.doc.content.size - 1)
  assert.ok(isTargetCurrent(editor, target))
  assert.equal(applySources(editor, target, sources), 'applied')
  const first = editor.state.doc.child(0)
  assert.equal(first.child(0).marks[0].type.name, 'bold')
  const links = first.content.content.filter(n => n.marks[0]?.type.name === 'link')
  assert.deepEqual(links.map(n => n.marks[0].attrs.href), sources.map(s => s.url))
  assert.equal(first.textContent, '본문 ' + sources.map(formatSource).join(' '))
  assert.deepEqual(links.map(n => n.text), sources.map(s => s.label))
  assert.equal(editor.state.doc.child(1).textContent, '다른 문단')
  assert.equal(applySources(editor, target, sources), 'stale')
})

test('a batch is one undo, isolated from adjacent edits on both sides', t => {
  const editor = setup(t)
  editor.commands.setTextSelection(editor.state.doc.content.size - 1)
  editor.commands.insertContent(' 앞')
  const before = editor.getJSON()
  assert.equal(applySources(editor, getTarget(editor)!, sources), 'applied')
  const applied = editor.getJSON()
  editor.commands.insertContent(' 뒤')
  assert.ok(undo(editor.state, editor.view.dispatch))
  assert.deepEqual(editor.getJSON(), applied)
  assert.ok(undo(editor.state, editor.view.dispatch))
  assert.deepEqual(editor.getJSON(), before)
  assert.ok(redo(editor.state, editor.view.dispatch))
  assert.deepEqual(editor.getJSON(), applied)
})

test('edits, including mark-only changes, invalidate a captured paragraph', t => {
  const editor = setup(t)
  const target = getTarget(editor)!
  editor.commands.setTextSelection({ from: 1, to: 2 })
  editor.commands.setMark('bold')
  assert.equal(getTarget(editor)?.text, target.text)
  assert.equal(isTargetCurrent(editor, target), false)
  assert.equal(applySources(editor, target, sources), 'stale')
  const updated = getTarget(editor)!
  editor.commands.insertContent('수정')
  assert.equal(applySources(editor, updated, sources), 'stale')
  assert.doesNotMatch(editor.getHTML(), /href/)
})

test('cross-block selections, headings, and orphan blank lines lack a target', t => {
  const editor = setup(t, '<h2>제목</h2><p></p><p>본문</p>')
  assert.equal(getTarget(editor), null)
  editor.commands.setTextSelection(5)
  assert.equal(getTarget(editor), null)
  editor.commands.setTextSelection({ from: 5, to: 8 })
  assert.equal(getTarget(editor), null)
})

test('read-only mode and a rejected transaction never report a successful write', t => {
  const editor = setup(t, '<p>본문</p>', { characterCount: { limit: 4 } })
  const target = getTarget(editor)!
  const before = editor.state.doc
  editor.setEditable(false)
  assert.equal(applySources(editor, target, sources), 'readonly')
  editor.setEditable(true)
  assert.equal(applySources(editor, target, sources), 'invalid')
  assert.equal(editor.state.doc, before)
})

test('malformed and unsafe links reject the entire batch', t => {
  const editor = setup(t)
  const target = getTarget(editor)!
  assert.equal(applySources(editor, target, []), 'invalid')
  for (const url of ['javascript:alert(1)', 'https://person@example.org', '/relative', 'https://']) {
    assert.equal(applySources(editor, target, [...sources, { ...sources[0], url }]), 'invalid')
  }
  assert.equal(editor.getHTML(), '<p>본문</p>')
})

test('standalone shortcut consumes only the slash query before opening', t => {
  const opened: string[] = []
  const editor = new Editor({
    extensions: [
      Document, Paragraph, Text,
      createSandboxSlash(instance => opened.push(instance.getText())),
    ],
    content: '<p>본문/출처검수</p>',
  })
  t.after(() => editor.destroy())
  editor.commands.setTextSelection(editor.state.doc.content.size - 1)
  editor.view.dom.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Enter', keyCode: 13 }))
  assert.deepEqual(opened, ['본문'])
  assert.equal(editor.getHTML(), '<p>본문</p>')
})
