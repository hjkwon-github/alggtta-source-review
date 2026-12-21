import { Extension, type Editor } from '@tiptap/core'
import { Plugin } from '@tiptap/pm/state'

const trigger = '/출처검수'

/** The standalone Tiptap demo has no host slash menu. */
export function createSandboxSlash(onOpen: (editor: Editor) => void) {
  return Extension.create({
    name: 'sourceReviewShortcut',
    priority: 1000,
    addProseMirrorPlugins() {
      const { editor } = this
      return [new Plugin({
        props: {
          handleKeyDown(view, event) {
            if (event.key !== 'Enter' || event.isComposing || view.composing || !view.editable ||
                event.shiftKey || event.altKey || event.ctrlKey || event.metaKey) return false
            const { state } = view
            const { empty, $from } = state.selection
            if (!empty || $from.parentOffset < trigger.length) return false
            const start = $from.pos - trigger.length
            if (state.doc.textBetween(start, $from.pos, '', '\uFFFC') !== trigger) return false
            view.dispatch(state.tr.delete(start, $from.pos))
            if (view.state.doc !== state.doc) onOpen(editor)
            return true
          },
        },
      })]
    },
  })
}
