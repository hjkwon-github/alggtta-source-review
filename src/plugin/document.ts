import type { Editor } from '@tiptap/core'
import { closeHistory } from '@tiptap/pm/history'
import { Fragment, type Node } from '@tiptap/pm/model'

export interface ReviewTarget {
  readonly pos: number
  readonly text: string
  readonly node: Node
}

export type ApprovedSource = { url: string, label: string } & ({ week: string } | { year: string })

export function getTarget(editor: Editor): ReviewTarget | null {
  if (editor.isDestroyed) return null
  const { $from, $to } = editor.state.selection
  if (!$from.sameParent($to) || $from.parent.type.name !== 'paragraph') return null

  let node = $from.parent
  let pos = $from.before()
  // A command on a new line refers to the paragraph directly above it.
  if (node.content.size === 0) {
    const previous = editor.state.doc.resolve(pos).nodeBefore
    if (previous?.type.name !== 'paragraph') return null
    node = previous
    pos -= node.nodeSize
  }
  return node.textContent.trim() ? { pos, text: node.textContent, node } : null
}

/** ProseMirror nodes are immutable. A replacement, even with identical text,
 * or a shifted position requires the editor to select the paragraph again. */
export function isTargetCurrent(editor: Editor, { pos, node }: ReviewTarget): boolean {
  if (editor.isDestroyed) return false
  const { doc } = editor.state
  return pos >= 0 && pos < doc.content.size && doc.nodeAt(pos) === node
}

function parts(source: ApprovedSource) {
  const { label } = source
  const date = 'year' in source ? source.year : source.week
  return ['[', label, ` · ${date}]`] as const
}

export function formatSource(source: ApprovedSource): string {
  return parts(source).join('')
}

function validSource(source: ApprovedSource): boolean {
  const { url, label } = source
  const date = 'year' in source ? source.year : source.week
  if (!label.trim() || !date.trim() || /[\r\n]/.test(label + date)) return false
  if (!/^https?:\/\//i.test(url) || /[\s\\]/.test(url) || !URL.canParse(url)) return false
  const parsed = new URL(url)
  return !parsed.username && !parsed.password
}

export type ApplyResult = 'applied' | 'readonly' | 'stale' | 'invalid'

/** Append a single history event to the captured paragraph, regardless of
 * the cursor's current location. The host supplies only explicitly approved links. */
export function applySources(
  editor: Editor,
  target: ReviewTarget,
  sources: readonly ApprovedSource[],
): ApplyResult {
  if (editor.isDestroyed || !editor.isEditable) return 'readonly'
  if (!isTargetCurrent(editor, target)) return 'stale'
  const { state } = editor
  const { schema } = state
  const link = schema.marks.link
  if (!link || !sources.length || !sources.every(validSource)) return 'invalid'

  const content = Fragment.fromArray(sources.flatMap(source => {
    const [open, label, close] = parts(source)
    return [
      schema.text(' ' + open),
      schema.text(label, [link.create({ href: source.url })]),
      schema.text(close),
    ]
  }))
  const { pos, node } = target
  if (!node.canReplace(node.childCount, node.childCount, content)) return 'invalid'

  const end = pos + node.nodeSize - 1
  const tr = state.tr.insert(end, content).setMeta('preventAutolink', true)
  editor.view.dispatch(closeHistory(tr))
  // A host transaction filter (e.g. a character limit) can veto the write.
  if (editor.state.doc === state.doc) return 'invalid'
  // Keep the next keystroke out of this undo group as well.
  editor.view.dispatch(closeHistory(editor.state.tr))
  return 'applied'
}
