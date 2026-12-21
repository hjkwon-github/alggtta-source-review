import { ArrowRightIcon, BoltIcon, ChatBubbleLeftRightIcon,
  ChartBarIcon, ComputerDesktopIcon, DevicePhoneMobileIcon, FireIcon, GlobeAsiaAustraliaIcon,
  ShoppingBagIcon, HomeModernIcon, LanguageIcon, MagnifyingGlassIcon, MusicalNoteIcon, PencilSquareIcon,
  XMarkIcon } from '@heroicons/react/24/outline'
import type { Subject } from '../hooks/useSubject'
import { CATEGORIES } from '../questions'

const icons: Record<string, typeof ComputerDesktopIcon> = {
  'products-electronics-computers': ComputerDesktopIcon,
  'products-electronics-audio': MusicalNoteIcon,
  'products-home-vacuums': HomeModernIcon,
  'products-electronics-phones': DevicePhoneMobileIcon,
  'products-sports-running': BoltIcon,
  'services-travel-booking': GlobeAsiaAustraliaIcon,
  'software-ai-assistants': ChatBubbleLeftRightIcon,
  'software-education-languages': LanguageIcon,
  'products-home-coffee-machines': FireIcon,
  'products-food-coffee': ShoppingBagIcon,
}

export function SubjectPicker({ subject, close, pending }: { subject: Subject, close: () => void, pending: boolean }) {
  const { results, choose, query, changing, searchSuggestions } = subject
  const suggested = searchSuggestions?.rows[0]?.category
  const search = query.trim()
  return <>
    <div className="subject-head flex items-center justify-between">
      <b className="flex items-center gap-2"><ChartBarIcon />GenRank 자료</b>
      <button className="ue-btn ue-btn-sm ue-btn-ghost ue-btn-square" aria-label={changing ? '주제 변경 취소' : '검수 닫기'}
        onClick={changing ? subject.cancel : close}><XMarkIcon /></button>
    </div>
    <div className="picker review-scroll">
      <h2>{changing ? '다른 주제 찾기' : '어떤 주제로 쓸까요?'}</h2>
      <p>{pending ? '주제를 바꾸면 선택 중인 출처가 초기화됩니다. 작성한 글과 반영한 링크는 유지됩니다.' :
        '주제를 고르거나 글을 쓰면 관련 질문과 AI가 인용한 출처를 보여 드려요.'}</p>
      <form className="search-subject flex items-center gap-2" onSubmit={event => {
        event.preventDefault()
        if (search && (suggested || results.length <= 1)) choose(suggested ?? results[0])
      }}>
        <MagnifyingGlassIcon />
        <input aria-label="주제 검색" placeholder="예: 대학생 노트북" value={query} maxLength={100}
          autoComplete="off" onChange={event => subject.setQuery(event.target.value)} />
        {query && <button type="button" aria-label="검색어 지우기" onClick={() => subject.setQuery('')}><XMarkIcon /></button>}
        <button className="ue-btn ue-btn-primary ue-btn-sm ue-btn-square" type="submit" disabled={!search || (!suggested && results.length > 1)}
          aria-label="입력한 주제로 시작"><ArrowRightIcon /></button>
      </form>
      {suggested && <button className="ue-btn ue-btn-block detect" onClick={() => choose(suggested)}>
        관련 질문 {searchSuggestions.rows.length}개 보기 <ArrowRightIcon />
      </button>}
      <div className="topic-count" aria-live="polite">{search ? '검색 결과' : 'GenRank 연결 주제'} <b>{results.length}</b></div>
      {!!results.length && <div className="subject-grid">
        {results.map(category => {
          const Icon = icons[category.key] ?? ChartBarIcon
          return <button key={category.key} className="ue-btn" onClick={() => choose(category)}>
            <Icon />{category.title}
          </button>
        })}
      </div>}
      {search && !suggested && !results.length && <div className="unmeasured">
        <p>이 주제에 연결된 GenRank 자료가 없습니다. 자료 없이 글을 시작할 수 있어요.</p>
        <button className="ue-btn ue-btn-block" onClick={() => choose()}><PencilSquareIcon />입력한 주제로 쓰기</button>
      </div>}
      {changing && <button className="ue-btn ue-btn-ghost ue-btn-block detect" onClick={subject.autoDetect}>글에서 주제 자동 찾기</button>}
    </div>
    {!changing && <p className="topic-note">목록에 없는 주제도 검색창에 입력해 자유롭게 작성할 수 있어요.</p>}
  </>
}

export function SubjectBar({ subject }: { subject: Subject }) {
  return <div className="subject-bar flex items-center gap-2">
    <b className="truncate" title={subject.label}>{subject.label}</b>
    {subject.automatic && <span>자동 감지</span>}
    <button className="ue-btn ue-btn-ghost ue-btn-sm" onClick={subject.change}>주제 변경</button>
  </div>
}

export function CustomSubject({ subject, close }: { subject: Subject, close: () => void }) {
  return <div className="failure custom-subject">
    <button className="ue-btn ue-btn-sm ue-btn-ghost ue-btn-square" aria-label="검수 닫기" onClick={close}><XMarkIcon /></button>
    <PencilSquareIcon />
    <h3>자유 주제로 작성 중입니다</h3>
    <p>현재 주제에 연결된 GenRank 측정 자료가 없습니다. 출처를 비교하려면 {CATEGORIES.length}개 주제 중 하나를 선택하세요.</p>
    <button className="ue-btn ue-btn-sm" onClick={subject.change}>연결 가능한 주제 보기</button>
  </div>
}
