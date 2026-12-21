import { useEditorState } from '@tiptap/react'
import type { Editor } from '@tiptap/core'

export function useToolbarState(editor: Editor) {
  const state = useEditorState({
    editor,
    selector: ({ editor: e }) => ({
      undo: e.can().undo(), redo: e.can().redo(),
      bold: e.isActive('bold'), italic: e.isActive('italic'),
      underline: e.isActive('underline'), strike: e.isActive('strike'),
      bulletList: e.isActive('bulletList'), blockquote: e.isActive('blockquote'),
      heading: e.isActive('heading', { level: 2 }),
    }),
  })
  return {
    state,
    undo: () => editor.chain().focus().undo().run(),
    redo: () => editor.chain().focus().redo().run(),
    bold: () => editor.chain().focus().toggleBold().run(),
    italic: () => editor.chain().focus().toggleItalic().run(),
    underline: () => editor.chain().focus().toggleUnderline().run(),
    strike: () => editor.chain().focus().toggleStrike().run(),
    heading: () => editor.chain().focus().toggleHeading({ level: 2 }).run(),
    bulletList: () => editor.chain().focus().toggleBulletList().run(),
    blockquote: () => editor.chain().focus().toggleBlockquote().run(),
  }
}
