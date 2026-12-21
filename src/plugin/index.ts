import { definePlugin, type Editor } from '@alggtta/editor/plugin'
import { ClipboardDocumentCheckIcon } from '@heroicons/react/24/outline'

export * from './document'

export function createSourceReviewPlugin(onOpen: (editor: Editor) => void) {
  return definePlugin({
    id: 'alggtta.source-review',
    version: '0.1.0',
    slashCommands: [{
      id: 'alggtta.source-review.open',
      title: '출처검수',
      description: 'GenRank 주간 인용 변화를 보고 원문 확인 후 출처를 추가합니다.',
      icon: ClipboardDocumentCheckIcon,
      keywords: ['출처 검수', '인용', 'genrank', 'sources'],
      // The host removes the matched slash query before calling this command.
      command: onOpen,
    }],
  })
}
