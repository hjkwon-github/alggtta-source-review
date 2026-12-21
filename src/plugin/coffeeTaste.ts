// Vezzulli, Rocchetti, Lambri & Lucini (2022), Foods 11(6), 807, Table 2.
// https://doi.org/10.3390/foods11060807 · CC BY 4.0. Selected medians,
// reordered by variety and translated. These are not GenRank observations.
export const study = {
  title: '커피 추출 방식별 관능 평가 · Foods, 표 2',
  author: 'Vezzulli 외', year: '2022', domain: 'mdpi-res.com',
  url: 'https://mdpi-res.com/d_attachment/foods/foods-11-00807/article_deploy/foods-11-00807.pdf#page=13',
} as const

export const methods = {
  filter: '자동 필터 드립', espresso: '에스프레소', moka: '모카포트', neapolitan: '나폴리식 포트',
}
export type Method = keyof typeof methods
export const varieties = { arabica: '아라비카', robusta: '로부스타' }
export type Variety = keyof typeof varieties
export const attributes = ['산미', '쓴맛', '바디감', '향 강도', '떫은맛'] as const
export type Attribute = typeof attributes[number]
type Scores = readonly [number, number, number, number, number]

const scores: Record<Variety, Record<Method, Scores>> = {
  arabica: {
    filter: [1.8, 1.2, 2.3, 4.8, 1.0], espresso: [3.8, 4.0, 6.0, 6.7, 2.0],
    moka: [3.1, 3.4, 4.7, 5.4, 2.1], neapolitan: [1.4, 3.1, 4.1, 4.1, 2.3],
  },
  robusta: {
    filter: [2.2, 3.5, 2.7, 5.2, 1.3], espresso: [3.3, 4.7, 5.8, 6.2, 2.8],
    moka: [1.9, 3.3, 4.9, 5.6, 1.7], neapolitan: [2.1, 2.9, 3.4, 4.0, 1.4],
  },
}

const brewing: [Method, RegExp][] = [
  ['filter', /드립|필터커피|필터식|브루잉커피|drip|filtercoffee|pourover/],
  ['espresso', /에스프레소|에스프레쏘|espresso/],
  ['moka', /모카포트|모카팟|mokapot/],
  ['neapolitan', /나폴리(?:식)?포트|네아폴리탄|neapolitan/],
]
const intensity: [Attribute, RegExp][] = [
  ['산미', /산미|신맛|새콤|시큼|체감산도|acidity|sour/],
  ['쓴맛', /쓴맛|씁쓸|쓴커피|더쓴|bitter/],
  ['바디감', /바디감|무게감|질감|묵직|body/],
  ['향 강도', /향미|풍미|향기|향의|향이|향차이|향강도|아로마|aroma/],
  ['떫은맛', /떫은|떫다|떫어|astringen/],
]
const clean = (value: string) => value.normalize('NFKC').toLowerCase()
  .replace(/\[[^\[\]\n]+·\s*\d{4}(?:-\d\d-\d\d)?\]/g, '').replace(/\s|&#x20;|&nbsp;/g, '')

function parse(raw: string) {
  const text = clean(raw)
  const found = brewing.flatMap(([id, pattern]) => {
    const index = text.search(pattern)
    return index < 0 ? [] : [{ id, index }]
  }).sort((a, b) => a.index - b.index).map(row => row.id)
  const matches = intensity.filter(([, pattern]) => pattern.test(text))
  const focus = matches[0]?.[0]
  const general = /(?<![신쓴은단])맛(?:의?차|비교|은|이|을비교|과|의?특징|어때|다른|[?.!]|$)|flavou?r|taste/.test(text)
  return {
    text, found, focus, sensory: !!focus || general, profile: general || matches.length > 1,
    machine: /머신커피|(?:드립과|드립이랑|드립커피와|드립커피랑)머신|머신으로|머신추출/.test(text),
    excluded: /캡슐|드립백|콜드브루|프렌치프레스|더치커피|아메리카노|라떼|카푸치노|디카페인|세탁기|드립농담|수소이온|산성도|ph값|적정산도/.test(text),
  }
}

export interface TasteMatch {
  pair: [Method, Method]
  assumed: boolean
  profile: boolean
  focus?: Attribute
  basis: '문단' | '제목' | '주제'
}

/** Use an explicit pair in the active paragraph before consulting the heading.
 * A machine is ambiguous, so any provisional comparison must be labelled. */
export function tasteMatch(paragraph: string, title = '', hint = ''): TasteMatch | null {
  const current = parse(paragraph)
  if (current.excluded) return null
  const parent = parse(title || hint)
  const hasText = !!current.text
  const context = hasText ? current : parent
  if (context.excluded || context.found.length > 2) return null
  if (hasText && !current.sensory &&
    (!parent.sensory || !current.found.length || /추천|구매|모델|제품|브랜드|링크|인용|출처|순위|추이/.test(current.text))) return null
  if (!current.sensory && !parent.sensory) return null
  const ids = [...context.found]
  const namedMachine = context.machine && ids.length === 1
  if (hasText && !namedMachine && ids.length < 2 && !parent.excluded && parent.found.length <= 2) {
    for (const id of parent.found) if (!ids.includes(id)) ids.push(id)
  }
  const assumed = ids.length === 1 && ids[0] !== 'espresso' &&
    (context.machine || (hasText && parent.machine && !parent.excluded && parent.found.includes(ids[0])))
  if (assumed) ids.push('espresso')
  if (ids.length !== 2) return null
  return {
    pair: [ids[0], ids[1]], assumed, focus: current.focus ?? parent.focus,
    profile: (current.sensory ? current : parent).profile,
    basis: hasText ? '문단' : title ? '제목' : '주제',
  }
}

export function tasteRows(variety: Variety, pair: [Method, Method], focus?: Attribute) {
  const [left, right] = pair.map(method => scores[variety][method])
  const rows = attributes.map((name, i) => ({
    name, left: left[i], right: right[i], delta: Number((right[i] - left[i]).toFixed(1)),
  }))
  return rows.sort((a, b) => Number(b.name === focus) - Number(a.name === focus))
}
