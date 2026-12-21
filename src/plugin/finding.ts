import type { Question } from '../questions.ts'

type Finding = { label: string, value: string, detail: string }
type Chart = 'links' | 'matrix' | 'mentions' | 'history'

function historyFinding(history: NonNullable<Question['history']>, week?: number): Finding | null {
  const { weeks, series, metric } = history
  const rank = metric === 'rank'
  const unit = rank ? '위' : '곳'
  let best: { name: string, index: number, before: number, after: number, change: number } | undefined

  // Compare only adjacent measurements. On equal magnitudes prefer a rise,
  // then the most recent interval, then the first line in the chart.
  for (let i = weeks.length - 1; i > 0; i--) {
    if (week !== undefined && i !== week) continue
    if (Date.parse(weeks[i]) - Date.parse(weeks[i - 1]) !== 7 * 86_400_000) continue
    for (const { name, values } of series) {
      const before = values[i - 1]
      const after = values[i]
      if (before == null || after == null) continue
      const change = rank ? before - after : after - before
      if (!best || Math.abs(change) > Math.abs(best.change) ||
          (Math.abs(change) === Math.abs(best.change) && change > best.change)) {
        best = { name, index: i, before, after, change }
      }
    }
  }
  if (!best) return null
  const { name, index, before, after, change } = best
  const from = weeks[index - 1].slice(5).replace('-', '.')
  const to = weeks[index].slice(5).replace('-', '.')
  const direction = rank ? (change > 0 ? '계단 상승' : '계단 하락') : (change > 0 ? '곳 증가' : '곳 감소')
  return {
    label: rank ? '주간 순위 최대 변화' : '언급한 AI 수 최대 변화',
    value: change === 0 ? '변동 없음' : Math.abs(change) + direction,
    detail: `${name} · ${from} ${before}${unit} → ${to} ${after}${unit}`,
  }
}

/** Summarize only the displayed measurements. A week is a zero-based chart index. */
export function chartFinding(question: Question, chart: Chart, week?: number, service?: string): Finding | null {
  if (chart === 'history') return question.history ? historyFinding(question.history, week) : null
  if (chart === 'mentions') {
    const rows = question.mentions.filter(row => row.trials > 0 && row.count >= 0 && row.count <= row.trials)
    if (!rows.length) return null
    const high = Math.max(...rows.map(row => row.count / row.trials))
    const top = rows.filter(row => row.count / row.trials === high)
    return {
      label: '최근 4주 최고 언급 비율',
      value: (100 * top[0].count / top[0].trials).toFixed(1) + '%',
      detail: top.map(row => `${row.name} (${row.count}/${row.trials})`).join(', '),
    }
  }

  const measured = question.services.filter(row => row.links !== null &&
    (service === undefined || row.name === service))
  if (!measured.length) return null
  if (chart === 'links') {
    const high = Math.max(...measured.map(row => row.links!))
    return {
      label: service === undefined ? '가장 많은 인용 링크' : '선택한 AI의 인용 링크',
      value: high + '개',
      detail: measured.filter(row => row.links === high).map(row => row.name).join(', '),
    }
  }

  // Matrix rows are a subset of cited domains, not a count of linked pages.
  if (!question.sources.length) return null
  if (service !== undefined) {
    const sites = question.sources.filter(row => row.models.includes(service))
    return { label: '선택한 AI가 인용한 사이트', value: sites.length + '곳',
      detail: `${service} · 표에 표시된 ${question.sources.length}곳 중` }
  }
  const rows = question.sources.map(row => ({
    domain: row.domain, count: measured.filter(s => row.models.includes(s.name)).length,
  }))
  const high = Math.max(...rows.map(row => row.count))
  if (!high) return null
  const domains = rows.filter(row => row.count === high).map(row => row.domain)
  return { label: '같은 사이트를 인용한 AI', value: high + '곳', detail: '표에서 최다 · ' + domains.join(', ') }
}
