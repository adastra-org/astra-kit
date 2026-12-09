import { createContext, use } from 'react'
import type { GooEngine } from './engine'

export const Ctx = createContext<GooEngine | null>(null)

/** El motor del `<Goo>` más cercano. */
export function useGooEngine(): GooEngine {
  const e = use(Ctx)
  if (!e) throw new Error('useGooEngine: falta un <Goo> arriba')
  return e
}
