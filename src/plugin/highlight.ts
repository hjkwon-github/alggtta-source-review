import { Extension } from '@tiptap/core'
import { Plugin, PluginKey } from '@tiptap/pm/state'
import { Decoration, DecorationSet } from '@tiptap/pm/view'
import type { ReviewTarget } from './document'

export const highlightKey = new PluginKey<ReviewTarget | null>('reviewHighlight')

// A decoration survives focus changes without adding marks to saved documents.
export const reviewHighlight = Extension.create({
  name: 'reviewHighlight',
  addProseMirrorPlugins() {
    return [new Plugin({
      key: highlightKey,
      state: {
        init: () => null,
        apply: (tr, target) => tr.getMeta(highlightKey) === undefined ? target : tr.getMeta(highlightKey),
      },
      props: {
        decorations(state) {
          const target = highlightKey.getState(state)
          if (!target || target.pos >= state.doc.content.size || state.doc.nodeAt(target.pos) !== target.node) return null
          return DecorationSet.create(state.doc, [
            Decoration.node(target.pos, target.pos + target.node.nodeSize, { class: 'review-target' }),
          ])
        },
      },
    })]
  },
})
