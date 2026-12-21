import type { Question } from './questions.ts'

// GenRank.com, Korean national edition of 2026-12-20, read on 2026-12-21.
// services = this week's link totals in AI별 답변, including repeated domains.
// sources = a subset of the links. Models refer to the domain, not necessarily
// the same URL. Product names and article titles are abbreviated for display.
// mentions = four-week fractions in GenRank.com 순위, in published rank order.
// history = 순위 추이, editions 2026-49 through 2026-52, oldest first.
// https://www.genrank.com/methodology?hl=ko
const week = '2026-12-20'
const weeks = ['2026-11-29', '2026-12-06', '2026-12-13', week]
const warnings = ['12월 6일 측정부터 한국어 AI 서비스가 8곳에서 6곳으로 바뀌었습니다.']

function services(chatGPT: number, briefing: number, claude: number, gemini: number, overview: number, tab: number) {
  return [
    { name: 'ChatGPT', links: chatGPT },
    { name: '네이버 AI 브리핑', links: briefing },
    { name: 'Claude', links: claude },
    { name: 'Gemini', links: gemini },
    { name: '구글 AI 개요', links: overview },
    { name: '네이버 AI탭', links: tab },
  ]
}

export const questionSamples: Question[] = [
  // https://www.genrank.com/ko-kr/q/home-coffee-machines-best-fully-automatic
  {
    topic: 'automatic', question: '관리 쉬운 전자동 커피머신 추천해 줘', week,
    services: services(2, 7, 5, 4, 11, 5),
    sources: [
      {
        domain: 'blog.alacartemall.com', title: '알아서 청소하는 전자동 커피머신의 비밀',
        url: 'https://blog.alacartemall.com/easy-clean-coffee-machines/',
        models: ['구글 AI 개요'],
      },
      {
        domain: 'philips.co.kr', title: '필립스 2300 전자동 머신 EP2330/19 사양',
        url: 'https://www.philips.co.kr/c-p/EP2330_19',
        models: ['ChatGPT'],
      },
      {
        domain: 'youtube.com', title: '가정용 전자동 커피머신 5종 비교 영상',
        url: 'https://www.youtube.com/watch?v=cAam0DJBP2k',
        models: ['Gemini', '구글 AI 개요'],
      },
      {
        domain: 'choicemon.com', title: '가정용 전자동·캡슐 머신 7종 비교',
        url: 'https://choicemon.com/best-coffee-machine/',
        models: ['Claude'],
      },
    ],
    mentions: [
      { name: '필립스 1200 시리즈', count: 12, trials: 24 },
      { name: '필립스 라떼고 2300', count: 4, trials: 24 },
      { name: '드롱기 마그니피카 S', count: 7, trials: 24 },
      { name: '필립스 라떼고', count: 3, trials: 24 },
    ],
    history: {
      metric: 'rank', weeks,
      series: [
        { name: '필립스 1200 시리즈', values: [1, 1, 1, 1] },
        { name: '필립스 라떼고 2300', values: [3, 3, 2, 2] },
        { name: '드롱기 마그니피카 S', values: [2, 2, 3, 3] },
      ],
    },
    warnings,
  },
  // https://www.genrank.com/ko-kr/q/home-coffee-machines-best-drip-filter
  {
    topic: 'drip', question: '드립 커피머신 괜찮은 거 추천해 줘', week,
    services: services(3, 6, 6, 4, 12, 6),
    sources: [
      {
        domain: 'philips.co.kr', title: '드립 필터 커피 머신 제품 비교',
        url: 'https://www.philips.co.kr/c-m-ho/coffee/drip-filter-coffee-machines/latest',
        models: ['ChatGPT'],
      },
      {
        domain: 'gall.dcinside.com', title: '드립 커피메이커 선택 기준과 추천 제품',
        url: 'https://gall.dcinside.com/mgallery/board/view/?id=coffee&no=655657',
        models: ['네이버 AI 브리핑', 'Claude'],
      },
      {
        domain: 'news.jkn.co.kr', title: '2026 가성비 커피머신 추천 BEST 5 비교',
        url: 'https://news.jkn.co.kr/post/1021043',
        models: ['Claude'],
      },
      {
        domain: 'lefttable.com', title: '2026년 가정용 커피머신 10종 비교',
        url: 'https://lefttable.com/best-coffee-machine-for-home/',
        models: ['Claude'],
      },
    ],
    mentions: [
      { name: '필립스 HD7461/20', count: 5, trials: 24 },
      { name: '일렉트로룩스 얼티밋 테이스트 500', count: 4, trials: 24 },
      { name: '펠로우 에이든', count: 5, trials: 24 },
      { name: '모카마스터', count: 6, trials: 24 },
    ],
    history: {
      metric: 'rank', weeks,
      series: [
        { name: '필립스 HD7461/20', values: [3, 3, 1, 1] },
        { name: '일렉트로룩스 얼티밋 테이스트 500', values: [6, 5, 4, 2] },
        { name: '펠로우 에이든', values: [1, 1, 2, 3] },
      ],
    },
    warnings,
  },
  // https://www.genrank.com/ko-kr/q/espresso-machines-home-baristas-ko
  {
    topic: 'espresso', question: '홈바리스타에게 좋은 에스프레소 머신은?', week,
    services: services(3, 4, 4, 6, 5, 6),
    sources: [
      {
        domain: 'breville.com', title: '브레빌 바리스타 프로 BES878 제품 사양',
        url: 'https://www.breville.com/ko-kr/product/bes878',
        models: ['ChatGPT'],
      },
      {
        domain: 'influencenews.co.kr', title: '집에서도 카페처럼 즐기는 에스프레소 머신 추천 TOP 5',
        url: 'https://www.influencenews.co.kr/news/articleView.html?idxno=20750',
        models: ['Gemini', '구글 AI 개요'],
      },
      {
        domain: 'puckbean.com', title: '가정용 에스프레소 머신 비교와 추천',
        url: 'https://puckbean.com/best-espresso-machines-for-home-use-in-2026/',
        models: ['Claude'],
      },
      {
        domain: 'homeespressohq.com', title: '2026년 홈 에스프레소 머신 구매 가이드',
        url: 'https://homeespressohq.com/blog/best-espresso-machine-at-home/',
        models: ['Claude'],
      },
    ],
    mentions: [
      { name: '브레빌 밤비노 플러스', count: 14, trials: 24 },
      { name: '브레빌 바리스타 익스프레스', count: 11, trials: 24 },
      { name: '브레빌 BES878', count: 11, trials: 24 },
      { name: '브레빌 익스프레스 임프레스', count: 9, trials: 24 },
    ],
    history: {
      metric: 'rank', weeks,
      series: [
        { name: '브레빌 밤비노 플러스', values: [1, 1, 2, 1] },
        { name: '브레빌 바리스타 익스프레스', values: [2, 2, 1, 2] },
        { name: '브레빌 BES878', values: [4, 4, 3, 3] },
      ],
    },
    warnings,
  },
]
