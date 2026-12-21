import { useEffect } from 'react'
import { EditorContent, useEditor } from '@tiptap/react'
import Document from '@tiptap/extension-document'
import Text from '@tiptap/extension-text'
import Paragraph from '@tiptap/extension-paragraph'
import Heading from '@tiptap/extension-heading'
import Bold from '@tiptap/extension-bold'
import Italic from '@tiptap/extension-italic'
import Underline from '@tiptap/extension-underline'
import Strike from '@tiptap/extension-strike'
import Blockquote from '@tiptap/extension-blockquote'
import Link from '@tiptap/extension-link'
import { BulletList, ListItem } from '@tiptap/extension-list'
import { UndoRedo } from '@tiptap/extensions'
import { article, type HostProps } from '../article'
import { createSandboxSlash } from '../plugin/sandbox'
import { reviewHighlight } from '../plugin/highlight'

export default function SandboxHost({ blank, onReady, onOpen, readOnly }: HostProps) {
  const editor = useEditor({
    extensions: [Document, Text, Paragraph, Heading, Bold, Italic, Underline, Strike,
      Blockquote, BulletList, ListItem, UndoRedo, Link.configure({ openOnClick: false, autolink: false }),
      createSandboxSlash(onOpen), reviewHighlight],
    content: blank ? '<p></p>' : article, editable: !readOnly, immediatelyRender: false, shouldRerenderOnTransaction: false,
    onCreate: ({ editor }) => onReady(editor),
  })
  useEffect(() => { editor?.setEditable(!readOnly) }, [editor, readOnly])
  return <EditorContent editor={editor} />
}
