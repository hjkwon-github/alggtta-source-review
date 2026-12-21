import { ArrowDownIcon, ArrowRightIcon, ArrowTopRightOnSquareIcon, CalendarDaysIcon, CheckCircleIcon,
  ChartBarIcon, ClipboardDocumentCheckIcon, InformationCircleIcon, SparklesIcon, XMarkIcon } from '@heroicons/react/24/outline'
import { sourceId, type Review, type Filter } from '../hooks/useReview'
import { topicLabels } from '../hooks/useResearch'
import { formatSource } from '../plugin/document'
import type { Source } from '../data'
import { SLUGS, type Reference } from '../questions'
import { TasteComparison } from './TasteComparison'
import { AnswerComparison } from './AnswerComparison'
import { ResearchCharts } from './ResearchCharts'
import { CustomSubject, SubjectBar, SubjectPicker } from './SubjectPicker'
import { Dialog } from './Dialog'

function labelFor(kind: Filter, sample: boolean) {
  return {
    all: '전체', new: '신규', decreased: sample ? '하락' : '감소', increased: sample ? '상승' : '증가',
    unchanged: '유지', missing: '목록 밖',
  }[kind]
}

type Article = Source | (Reference & { week: string })

function SourceRow({ source, review }: { source: Article, review: Review }) {
  const { url, domain, title } = source
  const pageUrl = title === domain ? new URL(url) : null
  const key = sourceId(source)
  const sample = review.data?.mode === 'sample'
  const visited = review.visited.includes(key)
  const checked = review.selected.some(s => sourceId(s) === key)
  const count = (n: number | null) => n === null ? '—' : n + (sample ? '위' : '건')
  return <li className="source-row flex items-center gap-3" data-selected={checked}>
    <input className="ue-checkbox ue-checkbox-sm ue-checkbox-primary" type="checkbox"
      aria-label={domain + ' 원문 확인 및 선택'} title={visited ? '원문을 확인했습니다' : '먼저 원문을 열어 주세요'}
      checked={checked} disabled={!visited || review.locked} onChange={() => review.toggle(source)} />
    <div className="min-w-0 grow">
      <div className="row-meta flex items-center gap-2">
        {'models' in source ? <span className="citing">{source.models.join(' · ')}</span> : <>
          <span className="ue-badge ue-badge-sm" data-kind={source.kind}>{labelFor(source.kind, sample)}</span>
          <span className="flex items-center gap-1">{count(source.previous)}<ArrowRightIcon />{count(source.current)}</span>
        </>}
      </div>
      <div className="row-title" title={pageUrl ? url : title}>
        {pageUrl ? pageUrl.hostname.replace(/^www\./, '') + pageUrl.pathname : title}
      </div>
      <div className="domain">{domain}</div>
    </div>
    <a target="_blank" rel="noopener noreferrer" href={url} aria-label={domain + ' 원문 열기'}
      className="ue-btn ue-btn-sm article-link" onClick={() => review.visit(source)}
      onAuxClick={event => { if (event.button === 1) review.visit(source) }}>
      {visited ? '다시 열기' : '원문'}<ArrowTopRightOnSquareIcon />
    </a>
  </li>
}

function ParagraphTabs({ review }: { review: Review }) {
  const { paragraphs, follow } = review.research
  if (paragraphs.items.length < 2) return null
  return <div className="paragraph-tabs" ref={paragraphs.ref} role="group" aria-label="문단 이동">
    {paragraphs.items.map(({ pos, label, text }, index) =>
      <button key={pos} title={text} aria-label={`${index + 1}문단 ${label}`} aria-pressed={paragraphs.current === pos}
        onClick={() => { follow(); paragraphs.moveTo(pos) }}>
        <span>{index + 1}</span>{label}
      </button>)}
  </div>
}

function RelatedQuestions({ review }: { review: Review }) {
  const { data, research } = review
  if (!data) return null
  return <div className="review-scroll related" ref={research.scrollRef}>
    <div className="context-head">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <span className="scope">{data.currentWeek.replaceAll('-', '.')} · {data.mode === 'sample' ? '공개 자료 예시' : 'API 측정 자료'}</span>
        <a className="origin" href={data.sourceUrl} target="_blank" rel="noreferrer">출처 GenRank.com <ArrowTopRightOnSquareIcon /></a>
      </div>
      <h3 aria-live="polite">{review.subject.sample && research.summary.length === 3
        ? '커피머신 세 가지 방식 비교' : '관련 질문 ' + research.summary.length + '개'}</h3>
      <p>{research.taste ? 'GenRank의 머신 추천 질문입니다. 맛 평가 수치는 문단 분석에서 볼 수 있습니다.' : review.subject.sample ? '본문의 문단을 누르거나 아래 질문을 선택해 보세요.' : '질문을 선택하거나 문단에 비교할 대상을 입력하세요.'}</p>
    </div>
    <figure aria-label="질문별 인용 링크 수">
      <figcaption>AI 답변에 포함된 인용 링크 수</figcaption>
      {research.summary.map(row =>
        <button key={row.topic} onClick={() => research.pickTopic(row.topic)}>
          <span className="flex items-center justify-between gap-2">
            <b>{topicLabels[row.topic]}</b>
            <span>{row.measured === row.services ? 'AI ' + row.services + '곳' : 'AI ' + row.services + '곳 중 ' + row.measured + '곳 측정'}</span>
          </span>
          <span className="question-title">{row.title}<ArrowRightIcon /></span>
          <span className="flex items-center gap-3">
            <span className="track grow"><span className="fill" style={{ width: row.percent + '%' }} /></span>
            <strong>{row.measured ? row.links + '개' : '자료 없음'}</strong>
          </span>
        </button>)}
    </figure>
    <div className="warnings">
      <p>답변별 인용 링크를 합산했습니다. 같은 사이트가 여러 번 포함될 수 있습니다.</p>
      {data.warnings.map(warning => <p key={warning}>{warning}</p>)}
    </div>
  </div>
}

function ContextResults({ review }: { review: Review }) {
  const { question, match, service, sources, sourcesRef, focusService } = review.research
  const { data } = review
  if (!data) return null
  if (!question && review.research.summary.length) return <RelatedQuestions review={review} />
  if (!question || !match) return <div className="failure context-empty">
    <ChartBarIcon />
    <h3>연결된 질문이 없습니다</h3>
    {review.research.paragraphLength > 0 && <span className="typed-count">현재 문단 {review.research.paragraphLength}자 분석</span>}
    <p>{!data.questions?.length ? '이 측정 주의 질문별 자료가 없습니다.' :
      '이 예시는 커피머신을 다룹니다. ‘커피머신 추천’이나 ‘드립 커피 추이’를 입력해 보세요.'}</p>
    {data.warnings.map(warning => <p key={warning}>{warning}</p>)}
  </div>
  const url = 'https://www.genrank.com/ko-kr/q/' + SLUGS[question.topic]
  return <div className="review-scroll" ref={review.research.scrollRef} key={review.research.scope + review.research.panel}>
    <div className="context-head" aria-live="polite" data-testid="context-head">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <span className="scope">{question.week.replaceAll('-', '.')} · {data.mode === 'sample' ? '공개 자료 예시' : 'API 측정 자료'}</span>
        <a className="origin" href={url} target="_blank" rel="noreferrer">출처 GenRank.com <ArrowTopRightOnSquareIcon /></a>
      </div>
      <h3>{question.question}</h3>
      {review.research.manualTopic
        ? <button className="ue-btn ue-btn-sm ue-btn-ghost" onClick={() => review.research.pickTopic(undefined)}>관련 질문 다시 보기</button>
        : <div className="matched flex items-center gap-2 flex-wrap">{review.research.basis}에서 찾은 표현
          {match.terms.slice(0, 3).map(term => <span key={term} className="ue-badge ue-badge-sm">{term}</span>)}
        </div>}
    </div>
    {review.research.panel === 'answers' && review.research.taste && <p className="taste-disclaimer">GenRank의 머신 추천 질문입니다. 맛 평가 수치는 문단 분석에서 볼 수 있습니다.</p>}
    {review.research.panel === 'answers'
      ? <AnswerComparison question={question} review={review} />
      : <ResearchCharts question={question} research={review.research} />}
    <div className="context-sources" tabIndex={-1} ref={sourcesRef}>
      <div className="source-heading flex items-center gap-2 justify-between" aria-live="polite">
        <b>검수할 원문 <span>{sources.length}</span></b>
        {service ? <button className="ue-btn ue-btn-sm" onClick={() => focusService(service)}
          aria-label="서비스 필터 해제">{service}<XMarkIcon /></button>
          : <span>{review.research.chart === 'history'
            ? question.week.slice(5).replace('-', '.') + ' 측정 주 기준' : '원문 확인 후 선택'}</span>}
      </div>
      {!sources.length && <p className="no-results">이 서비스가 인용한 사이트가 제공된 원문 목록에 없습니다.</p>}
      <ul className="sources">
        {sources.map(s => <SourceRow key={s.domain} source={{ ...s, week: question.week }} review={review} />)}
      </ul>
      <div className="warnings">
        <p>서비스 이름은 해당 사이트를 인용한 AI입니다. 인용한 페이지는 대표 원문과 다를 수 있습니다.</p>
        <p>인용과 언급 횟수는 AI 답변에서 관측한 수치입니다. 품질이나 사실 여부는 원문으로 확인하세요.</p>
      </div>
    </div>
  </div>
}

function Results({ review }: { review: Review }) {
  const { data, filter, setFilter } = review
  if (!data) return null
  const sample = data.mode === 'sample'
  const day = (value: string) => value.replaceAll('-', '.')
  const options: Filter[] = ['all', 'new', 'decreased', 'increased', 'missing', 'unchanged']

  return <>
    <div className="measurement">
      <div className="flex items-center justify-between gap-2">
        <span className="dates flex items-center gap-2"><CalendarDaysIcon />{day(data.previousWeek)} <ArrowRightIcon /> {day(data.currentWeek)}</span>
        <a className="origin" target="_blank" rel="noopener noreferrer" href={data.sourceUrl}>출처 GenRank.com <ArrowTopRightOnSquareIcon /></a>
      </div>
      <div className="scope">{data.category} 전체 · {sample ? '공개 순위 예시' : 'API 인용 답변 수'} · {day(data.fetchedAt.slice(0, 10))} 확인</div>
      <div className="distribution" role="img" aria-label="검수 가능한 사이트의 변화별 구성">
        {options.slice(1).map(kind => {
          const size = data.sources.filter(source => source.kind === kind).length
          return size > 0 && <span key={kind} data-kind={kind} style={{ flex: size }} />
        })}
      </div>
      <div className="filters flex items-center gap-2 flex-wrap" role="group" aria-label="출처 필터">
        {options.map(key => {
          const size = data.sources.filter(source => key === 'all' || source.kind === key).length
          return size > 0 && <button key={key} aria-pressed={filter === key} className="ue-btn ue-btn-sm"
            onClick={() => setFilter(key)}>{key !== 'all' && <i data-kind={key} />}{labelFor(key, sample)} <span>{size}</span></button>
        })}
      </div>
    </div>
    <div className="review-scroll">
      <p className="instructions flex items-center gap-2"><InformationCircleIcon />원문을 열어 확인한 뒤 반영할 출처를 선택하세요.</p>
      <ul key={filter} className="sources">
        {data.sources.filter(source => filter === 'all' || source.kind === filter)
          .map(source => <SourceRow key={source.domain} source={source} review={review} />)}
      </ul>
      <div className="warnings">
        {data.warnings.map(warning => <p key={warning}>{warning}</p>)}
        <p>AI 답변의 인용 지표만으로 글의 사실 여부를 판단할 수 없습니다.</p>
      </div>
    </div>
  </>
}

function Preview({ review }: { review: Review }) {
  const close = () => review.setPreview(false)
  return <Dialog title="반영 전 미리보기" close={close}>
    <p>{review.chosen.some(s => 'year' in s) ? '문단 끝에 논문의 저자와 발행연도를 남기고, 측정 자료에는 측정 주를 표시합니다.' : '선택한 문단 끝에 링크와 측정 주를 추가합니다.'}</p>
    <div className="excerpt">{review.target?.text}
      {review.approved.map(source => <strong key={JSON.stringify(source)}> {formatSource(source)}</strong>)}
    </div>
    <ul className="approved">{review.chosen.map(source => <li key={sourceId(source)}>
      <a href={source.url} target="_blank" rel="noreferrer">{source.title} <ArrowTopRightOnSquareIcon /></a>
      <div className="domain">{source.domain} · {'year' in source ? source.year + '년 발행' : source.week + ' 측정 주'}</div>
    </li>)}</ul>
    {!review.canApply && <p role="alert">편집 상태나 문단이 바뀌었습니다. 검수 목록으로 돌아가 문단을 다시 선택해 주세요.</p>}
    <div className="ue-modal-action">
      <button data-testid="cancel" className="ue-btn" onClick={close}>취소</button>
      <button data-testid="apply" className="ue-btn ue-btn-primary" onClick={review.apply} disabled={!review.canApply}>
        <CheckCircleIcon />{review.approved.length}개 승인 후 반영
      </button>
    </div>
  </Dialog>
}

export function ReviewPanel({ review }: { review: Review }) {
  const { subject } = review
  return <aside id="review" tabIndex={-1} data-testid="review-panel" className="ue-card panel" aria-label="출처 검수">
    {subject.picking
      ? <SubjectPicker subject={subject} close={review.close} pending={!!review.selected.length} />
      : <>
        {!subject.sample && <SubjectBar subject={subject} />}
        {subject.category ? <MeasuredReview review={review} /> : <CustomSubject subject={subject} close={review.close} />}
      </>}
  </aside>
}

function MeasuredReview({ review }: { review: Review }) {
  const { target, stale, locked, selected, different, error, data } = review
  const { panel, setPanel, sources, showSources, service, focusService } = review.research
  const taste = panel === 'context' && review.research.taste
  const outdated = data?.mode === 'api' && Date.now() - Date.parse(data.fetchedAt) > 48 * 3_600_000
  return <>
    <div className="panel-heading flex items-center justify-between">
      <div className="panel-switch flex" role="group" aria-label="출처 보기">
        <button aria-pressed={panel === 'context'} onClick={() => setPanel('context')}><ChartBarIcon />문단 분석</button>
        <button aria-pressed={panel === 'answers'} onClick={() => { if (service) focusService(service); setPanel('answers') }}><SparklesIcon />AI 답변</button>
        <button aria-pressed={panel === 'weekly'} onClick={() => setPanel('weekly')}><ClipboardDocumentCheckIcon />주간 출처 변화</button>
      </div>
      <button className="ue-btn ue-btn-sm ue-btn-square ue-btn-ghost" aria-label="검수 닫기" onClick={review.close}><XMarkIcon /></button>
    </div>
    {panel !== 'weekly' && <ParagraphTabs review={review} />}
    {outdated && !taste && <div className="warning" role="alert">최근 자료를 확인하지 못했습니다. 마지막 저장본입니다.</div>}
    {taste ? <TasteComparison key={review.research.tasteKey} review={review} match={taste} />
      : error ? <div className="failure"><p role="alert">{error}</p><button className="ue-btn ue-btn-sm" onClick={review.retry}>다시 시도</button></div>
      : !data ? <p className="failure" role="status">두 측정 주를 확인하고 있습니다…</p>
      : panel === 'weekly' ? <Results review={review} /> : <ContextResults review={review} />}
    <div className="panel-footer">
      {selected.length > 0 && <div className="selection-list">
        {selected.map(s => <button key={sourceId(s)} disabled={locked} onClick={() => review.toggle(s)}
          aria-label={s.title + ' 선택 해제'} title={s.title}>{'year' in s ? s.author : s.domain}<XMarkIcon /></button>)}
      </div>}
      {review.message && <p role="alert">{review.message}</p>}
      {locked ? <div className="target-line">읽기 전용 상태에서는 문서에 반영할 수 없습니다.</div>
        : !review.size ? <div className="target-line">본문을 작성하면 문단에 출처를 반영할 수 있습니다.</div>
        : <div className="target-line flex items-center gap-2">
          <b>반영 문단</b>
          {stale || different || !target ? <span role="alert">{stale || different ? '문단이 변경됐습니다.' : '본문을 선택하세요.'}</span>
            : <span className="truncate">{target.text}</span>}
          {(stale || !target || different) && <button className="ue-btn ue-btn-sm" data-testid="retarget"
            onClick={review.retarget}>문단 다시 선택</button>}
        </div>}
      {taste && !selected.length ?
        <button className="ue-btn ue-btn-block review-jump" onClick={showSources}>
          연구 원문 확인하기 <ArrowDownIcon />
        </button>
        : panel !== 'weekly' && !selected.length && data && !review.research.question ?
        <button className="ue-btn ue-btn-block review-jump" onClick={() => setPanel('weekly')}>
          주간 출처 변화 보기 <ArrowRightIcon />
        </button>
        : panel !== 'weekly' && !selected.length && (sources.length || service) ?
        <button className="ue-btn ue-btn-block review-jump" onClick={() => {
          if (!sources.length && service) focusService(service)
          else showSources()
        }}>
          {sources.length ? <>검수할 원문 {sources.length}개 보기 <ArrowDownIcon /></>
            : <>관련 원문 없음 · 필터 해제 <XMarkIcon /></>}
        </button>
        : <button className="ue-btn ue-btn-primary ue-btn-block" data-testid="preview"
            disabled={!review.canApply} onClick={() => review.setPreview(true)}>
            {selected.length}개 선택 · 반영 전 미리보기 <ArrowRightIcon />
          </button>}
    </div>
    {review.preview && <Preview review={review} />}
  </>
}
