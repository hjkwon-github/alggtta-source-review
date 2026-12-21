// @alggtta/editor 8.1.0 quick actions append the target to the template.
// Drop only that exact duplicate so custom instructions remain intact.
export function editorText(prompt: string, selection: string, parent?: string) {
  const suffix = '\n\nTarget content:\n' + (selection || '(cursor only)')
  return {
    instruction: prompt.endsWith(suffix) ? prompt.slice(0, -suffix.length) : prompt,
    input: selection || parent || '',
  }
}
