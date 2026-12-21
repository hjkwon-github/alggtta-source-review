import { useState } from 'react'
import { methods, varieties, tasteRows, type Method, type TasteMatch, type Variety } from '../plugin/coffeeTaste'

export function useTasteComparison(match: TasteMatch) {
  const [profile, setProfile] = useState(match.profile)
  const [variety, setVariety] = useState<Variety>('arabica')
  const [override, setOverride] = useState<[Method, Method]>()
  const pair = override ?? match.pair
  const rows = tasteRows(variety, pair, match.focus)
  const focus = match.focus ? rows[0] : rows.reduce((top, row) =>
    Math.abs(row.delta) > Math.abs(top.delta) ? row : top)
  const leader = methods[focus.delta > 0 ? pair[1] : pair[0]]
  const difference = Math.abs(focus.delta).toFixed(1)
  function select(index: number, method: Method) {
    if (pair[1 - index] === method) return
    setOverride(index === 0 ? [method, pair[1]] : [pair[0], method])
  }
  const values = profile ? rows : (Object.keys(varieties) as Variety[]).map(bean => {
    const row = tasteRows(bean, pair, focus.name)[0]
    return { ...row, name: varieties[bean] }
  })
  return { rows: values, profile, setProfile, focus, leader, difference, pair, select, variety, setVariety,
    changed: !!override, reset: () => setOverride(undefined) }
}
