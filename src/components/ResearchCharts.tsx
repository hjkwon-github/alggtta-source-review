import type { Review } from '../hooks/useReview'
import type { Chart } from '../hooks/useResearch'
import type { Question } from '../questions'

type Research = Review['research']
function compact(name: string) {
  if (/^(Claude|Gemini)\b/.test(name)) return name.split(' ')[0]
  if (/^GPT-/.test(name)) return name.split(' ')[0]
  if (name === 'Google AI Overviews' || name === '구글 AI 개요') return 'AI 개요'
  if (name === 'Naver AI Briefing' || name === '네이버 AI 브리핑') return 'AI 브리핑'
  if (name === 'Naver AI Tab' || name === '네이버 AI탭') return 'AI탭'
  return name.replace('ChatGPT', 'Chat\u200bGPT')
}

function LinkBars({ question, research }: { question: Question, research: Research }) {
  const high = Math.max(1, ...question.services.map(service => service.links ?? 0))
  return <figure className="link-chart">
    <figcaption>AI 답변별 인용 링크 수 <small>단위 · 개</small></figcaption>
    {question.services.map(({ name, links }) =>
      <button key={name} className="bar-row" disabled={links === null}
        aria-pressed={research.service === name} onClick={() => research.focusService(name)}>
        <span>{name}</span>
        <span className="track"><span className="fill" style={{ width: (links ?? 0) / high * 100 + '%' }} /></span>
        <b>{links ?? '—'}</b>
      </button>)}
    <div className="chart-note">막대를 누르면 해당 서비스가 인용한 사이트만 보입니다.</div>
  </figure>
}

function CitationMatrix({ question, research }: { question: Question, research: Research }) {
  const labels = question.services.map(s => compact(s.name))
  return <figure className="matrix-chart">
    <figcaption>사이트별 인용 서비스 <small>도메인 기준</small></figcaption>
    <div className="matrix-scroll">
      <table aria-label="사이트별 인용 서비스" style={{ minWidth: Math.ceil(question.services.length * 37 / 0.68) }}>
        <thead><tr><th scope="col">사이트</th>{question.services.map(({ name, links }, i) =>
          <th key={name} scope="col">
            <button disabled={links === null} aria-label={name} aria-pressed={research.service === name}
              title={name} onClick={() => research.focusService(name)}>
                {labels.indexOf(labels[i]) === labels.lastIndexOf(labels[i]) ? labels[i] : name}
              </button>
          </th>)}</tr></thead>
        <tbody>{question.sources.map(source =>
          <tr key={source.domain}><th scope="row">{source.domain.replaceAll('.', '.\u200b')}</th>
            {question.services.map(({ name, links }) => {
              const found = source.models.includes(name)
              return <td key={name} data-focus={research.service === name}>
                {links === null ? '—' : <span className="matrix-cell" data-match={found} />}
                <span className="sr-only">{links === null ? '자료 없음' : found ? '인용' : '인용 없음'}</span>
              </td>
            })}
          </tr>)}</tbody>
      </table>
    </div>
    <div className="matrix-key chart-note">
      <span className="matrix-cell" data-match="true" />인용
      <span className="matrix-cell" />인용 없음
      {question.services.some(s => s.links === null) && <span>— 자료 없음</span>}
    </div>
  </figure>
}

function Mentions({ question, entity }: { question: Question, entity: string }) {
  return <figure className="mentions-chart">
    <figcaption>{entity}별 언급 비율 <small>최근 4주 · 언급 / 전체 답변</small></figcaption>
    {question.mentions.map(({ name, count, trials }, index) =>
      <div className="mention" key={index}>
        <div className="flex items-center justify-between gap-2">
          <span>{name}</span><span className="fraction">{count}/{trials} <b>{(count * 100 / trials).toFixed(1)}%</b></span>
        </div>
        <div className="track"><div className="fill" style={{ width: count / trials * 100 + '%' }} /></div>
      </div>)}
    <div className="chart-note">한 답변에서 여러 {entity}의 이름이 언급될 수 있습니다.</div>
  </figure>
}

const colors = ['#117561', '#c86a2a', '#5067b7']
const strokes = ['', '6 3', '2 3']

function History({ history, research }: { history: NonNullable<Question['history']>, research: Research }) {
  const { metric, series, weeks } = history
  const rank = metric === 'rank'
  const unit = rank ? '위' : '곳'
  const last = weeks.length - 1
  const week = Math.min(last, research.week ?? last)
  const low = rank ? 1 : 0
  const high = Math.max(low + 1, ...series.flatMap(s => s.values.map(n => n ?? low)))
  const x = (i: number) => 34 + i * 292 / last
  const y = (value: number) => 14 + 100 * (rank ? value - low : high - value) / (high - low)
  const ticks = high - low <= 4 ? Array.from({ length: high - low + 1 }, (_, i) => low + i)
    : [low, Math.round((high + low) / 2), high]
  return <figure className="history-chart">
    <figcaption>{rank ? '주간 제품 순위' : research.entity === '제품' ? '제품을 언급한 AI 서비스 수' : '서비스를 언급한 AI 수'}
      <small>{rank ? '1위가 가장 위' : '단위 · 곳'}</small></figcaption>
    <svg viewBox="0 0 350 130" role="img" aria-label={series.map(s =>
      s.name + ' ' + s.values.map((v, i) => weeks[i] + ' ' + (v === null ? '자료 없음' : v + unit)).join(', ')).join('. ')}>
      {ticks.map(v => <g key={v}>
        <text x="22" y={y(v) + 4} textAnchor="end">{v}</text>
        <line x1="32" x2="328" y1={y(v)} y2={y(v)} stroke="#dfe6e2" />
      </g>)}
      <line x1={x(week)} x2={x(week)} y1="4" y2="124" stroke="#859c94" strokeDasharray="3 3" />
      {series.map((s, j) => <g key={j} stroke={colors[j % colors.length]} fill="white" strokeWidth={2.5}>
        <path fill="none" strokeDasharray={strokes[j % strokes.length]} d={s.values.map((v, i) => v === null
          ? '' : (i === 0 || s.values[i - 1] === null ? 'M' : 'L') + x(i) + ',' + y(v)).join(' ')} />
        {s.values.map((v, i) => v !== null &&
          <circle key={i} cx={x(i)} cy={y(v)} r={week === i ? 4.6 : 3.1} />)}
      </g>)}
      {weeks.map((w, i) => <rect key={w} x={x(i) - 146 / last} y={0} height={130} width={292 / last}
        fill="transparent" onPointerEnter={() => research.focusWeek(i)} onClick={() => research.focusWeek(i)} />)}
    </svg>
    <div className="week-control flex items-center justify-between" role="group" aria-label="추이 측정 주">
      {weeks.map((w, i) => <button key={w} aria-label={w} aria-pressed={week === i}
        onClick={() => research.focusWeek(i)}>{w.slice(5).replace('-', '.')}</button>)}
    </div>
    <div className="history-legend" aria-live="polite">
      {series.map((s, i) => <div key={i}>
        <span className="series-swatch" style={{ borderColor: colors[i % colors.length] }} />{s.name}
        <strong>{s.values[week] === null ? '자료 없음' : s.values[week] + unit}</strong>
      </div>)}
    </div>
  </figure>
}

export function ResearchCharts({ question, research }: { question: Question, research: Research }) {
  const { choices, chart, chooseChart, recommended, labels: chartLabels, finding } = research
  if (!choices) return null
  return <section className="research-charts" data-chart={chart} aria-label="문단에 맞는 차트">
    {finding && <div className="chart-finding" role="status">
      <div>
        <b>{finding.label}</b>
        <div>{finding.detail}</div>
      </div>
      <strong>{finding.value}</strong>
    </div>}
    <div role="group" aria-label="차트 선택" className="chart-options">
      {(Object.keys(chartLabels) as Chart[]).map(key =>
        <button key={key} className="ue-btn ue-btn-sm" aria-pressed={chart === key}
          disabled={!choices[key]} onClick={() => chooseChart(key)}>{chartLabels[key]}</button>)}
    </div>
    {recommended && !choices[recommended] &&
      <p className="chart-note">{chartLabels[recommended]}에 필요한 측정 자료가 부족합니다.</p>}
    {chart === 'links' && <LinkBars question={question} research={research} />}
    {chart === 'matrix' && <CitationMatrix question={question} research={research} />}
    {chart === 'mentions' && <Mentions question={question} entity={research.entity} />}
    {chart === 'history' && question.history && <History history={question.history} research={research} />}
    {question.warnings.map(w => <p key={w} className="chart-note">{w}</p>)}
  </section>
}
