import { ArrowRightIcon, ArrowTopRightOnSquareIcon, CalendarDaysIcon, CheckCircleIcon,
  ClipboardDocumentCheckIcon, InformationCircleIcon, XMarkIcon } from '@heroicons/react/24/outline'
import type { Review, Filter } from '../hooks/useReview'
import { formatSource } from '../plugin/document'
import type { Source } from '../data'
import { Dialog } from './Dialog'

function labelFor(kind: Filter, sample: boolean) {
  return {
    all: '전체', new: '신규', decreased: sample ? '하락' : '감소', increased: sample ? '상승' : '증가',
    unchanged: '유지', missing: '목록 밖',
  }[kind]
}

function SourceRow({ source, review }: { source: Source, review: Review }) {
  const { url, domain, title, kind, previous, current } = source
  const sample = review.data?.mode === 'sample'
  const visited = review.visited.includes(domain)
  const checked = review.selected.includes(domain)
  const count = (n: number | null) => n === null ? '—' : n + (sample ? '위' : '건')
  return <li className="source-row flex items-center gap-3" data-selected={checked}>
    <input className="ue-checkbox ue-checkbox-sm ue-checkbox-primary" type="checkbox"
      aria-label={domain + ' 원문 확인 및 선택'} title={visited ? '원문을 확인했습니다' : '먼저 원문을 열어 주세요'}
      checked={checked} disabled={!visited || review.locked} onChange={() => review.toggle(domain)} />
    <div className="min-w-0 grow">
      <div className="row-meta flex items-center gap-2">
        <span className="ue-badge ue-badge-sm" data-kind={kind}>{labelFor(kind, sample)}</span>
        <span className="flex items-center gap-1">{count(previous)}<ArrowRightIcon />{count(current)}</span>
      </div>
      <div className="row-title" title={title}>{title}</div>
      <div className="domain">{domain}</div>
    </div>
    <a target="_blank" rel="noopener noreferrer" href={url} aria-label={domain + ' 원문 열기'}
      className="ue-btn ue-btn-sm article-link" onClick={() => review.visit(domain)}
      onAuxClick={event => { if (event.button === 1) review.visit(domain) }}>
      {visited ? '다시 열기' : '원문'}<ArrowTopRightOnSquareIcon />
    </a>
  </li>
}

function Results({ review }: { review: Review }) {
  const { data, filter, setFilter } = review
  if (!data) return null
  const sample = data.mode === 'sample'
  const day = (value: string) => value.replaceAll('-', '.')
  const options: Filter[] = ['all', 'new', 'decreased', 'increased', 'missing', 'unchanged']
  const outdated = !sample && Date.now() - Date.parse(data.fetchedAt) > 48 * 3_600_000
  return <>
    <div className="measurement">
      <div className="flex items-center justify-between gap-2">
        <span className="dates flex items-center gap-2"><CalendarDaysIcon />{day(data.previousWeek)} <ArrowRightIcon /> {day(data.currentWeek)}</span>
        <a className="origin" target="_blank" rel="noopener noreferrer" href={data.sourceUrl}>출처 GenRank.com <ArrowTopRightOnSquareIcon /></a>
      </div>
      <div className="scope">{data.category} · {sample ? '공개 순위 예시' : 'API 인용 답변 수'} · {day(data.fetchedAt.slice(0, 10))} 조회</div>
      {outdated && <div className="warning" role="alert">최근 자료를 확인하지 못했습니다. 마지막 저장본입니다.</div>}
      <div className="filters flex items-center gap-2 flex-wrap" role="group" aria-label="출처 필터">
        {options.map(key => {
          const size = data.sources.filter(source => key === 'all' || source.kind === key).length
          return size > 0 && <button key={key} aria-pressed={filter === key} className="ue-btn ue-btn-sm"
            onClick={() => setFilter(key)}>{labelFor(key, sample)} <span>{size}</span></button>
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
    <p>선택한 문단 끝에 링크와 측정 주를 추가합니다.</p>
    <div className="excerpt">{review.target?.text}
      {review.approved.map(source => <strong key={source.label}> {formatSource(source)}</strong>)}
    </div>
    <ul className="approved">{review.chosen.map(source => <li key={source.domain}>
      <a href={source.url} target="_blank" rel="noreferrer">{source.title} <ArrowTopRightOnSquareIcon /></a>
      <div className="domain">{source.domain} · {source.week} 측정 주</div>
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
  const { target, stale, locked, selected, different, error, data } = review
  return <aside id="review" tabIndex={-1} data-testid="review-panel" className="ue-card panel" aria-label="출처 검수">
    <div className="panel-heading flex items-center justify-between">
      <h2 className="flex items-center gap-2"><ClipboardDocumentCheckIcon />주간 출처 변화</h2>
      <button className="ue-btn ue-btn-sm ue-btn-square ue-btn-ghost" aria-label="검수 닫기" onClick={review.close}><XMarkIcon /></button>
    </div>
    {error ? <div className="failure"><p role="alert">{error}</p><button className="ue-btn ue-btn-sm" onClick={review.retry}>다시 시도</button></div>
      : !data ? <p className="failure" role="status">두 측정 주를 확인하고 있습니다…</p>
      : <Results review={review} />}
    <div className="panel-footer">
      {review.message && <p role="alert">{review.message}</p>}
      {locked ? <div className="target-line">읽기 전용 상태에서는 문서에 반영할 수 없습니다.</div>
        : <div className="target-line flex items-center gap-2">
          <b>반영 문단</b>
          {stale || !target ? <span role="alert">{stale ? '문단이 변경됐습니다.' : '본문을 선택하세요.'}</span>
            : <span className="truncate">{target.text}</span>}
          {(stale || !target || different) && <button className="ue-btn ue-btn-sm" data-testid="retarget"
            onClick={review.retarget}>문단 다시 선택</button>}
        </div>}
      <button className="ue-btn ue-btn-primary ue-btn-block" data-testid="preview"
        disabled={!review.canApply} onClick={() => review.setPreview(true)}>
        {selected.length}개 선택 · 반영 전 미리보기 <ArrowRightIcon />
      </button>
    </div>
    {review.preview && <Preview review={review} />}
  </aside>
}
