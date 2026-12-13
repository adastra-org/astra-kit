import type {
  ListMenuChangeCause,
  ListMenuChangeEvent,
  ListMenuData,
  ListMenuEvent,
  ListMenuItem,
  ListMenuKey,
  ListMenuValue,
} from '@adastrarp/nui'

// Lógica del menú de lista, sin React.

/** Filas visibles antes de que la lista haga scroll, alto de una fila simple y separación (px). */
export const VISIBLE_ROWS = 8
export const ROW_HEIGHT = 44
export const ROW_GAP = 4
export const LIST_PADDING = 6

/** `KeyboardEvent.key` que corresponde a cada tecla reenviada desde Lua (`menu:key`). */
export const LIST_MENU_KEYS: Record<ListMenuKey, string> = {
  up: 'ArrowUp',
  down: 'ArrowDown',
  left: 'ArrowLeft',
  right: 'ArrowRight',
  enter: 'Enter',
  back: 'Backspace',
}

/** Acción de una tecla real: las seis del contrato más Escape. `null` si la tecla no es del menú. */
export function keyAction(key: string): ListMenuKey | 'escape' | null {
  if (key === 'Escape') return 'escape'
  const hit = (Object.entries(LIST_MENU_KEYS) as [ListMenuKey, string][]).find(
    ([, k]) => k === key,
  )
  return hit ? hit[0] : null
}

/** Estado mutable del menú: ítem seleccionado, valor de cada ítem con `values` y estado de cada casilla. */
export interface ListMenuState {
  index: number
  values: number[]
  checks: boolean[]
}

const toInt = (v: unknown, fallback: number): number => {
  const n = typeof v === 'string' ? Number(v) : v
  return typeof n === 'number' && Number.isFinite(n) ? Math.trunc(n) : fallback
}

/** `i` dentro de `[0, count - 1]`; `-1` si no hay ítems. */
export const clampIndex = (i: number, count: number): number =>
  count <= 0 ? -1 : Math.min(count - 1, Math.max(0, i))

/** Da la vuelta: pasarse del final vuelve al principio y al revés. */
export const wrapIndex = (i: number, step: number, count: number): number =>
  count <= 0 ? -1 : (((i + step) % count) + count) % count

export function initState(data: ListMenuData): ListMenuState {
  const count = data.items.length
  return {
    index: clampIndex(toInt(data.startIndex, 0), count),
    values: data.items.map((it) =>
      clampIndex(toInt(it.defaultIndex, 0), it.values?.length ?? 0),
    ),
    checks: data.items.map((it) => it.checked === true),
  }
}

export const valueLabel = (v: ListMenuValue | undefined): string =>
  v === undefined ? '' : typeof v === 'string' ? v : v.label

export const valueDescription = (v: ListMenuValue | undefined) =>
  typeof v === 'object' ? v.description : undefined

/** Evento para Lua del ítem `index`: `valueIndex` solo si tiene `values`, `checked` solo si es casilla. */
export function itemEvent(
  id: string,
  items: ListMenuItem[],
  state: ListMenuState,
  index: number,
): ListMenuEvent {
  const item = items[index]!
  return {
    id,
    index,
    itemId: item.id,
    ...(item.values?.length ? { valueIndex: state.values[index] } : {}),
    ...(item.checked !== undefined ? { checked: state.checks[index] } : {}),
  }
}

/** `itemEvent` más la causa del cambio, para `menu:change`. */
export function changeEvent(
  id: string,
  items: ListMenuItem[],
  state: ListMenuState,
  index: number,
  cause: ListMenuChangeCause,
): ListMenuChangeEvent {
  return { ...itemEvent(id, items, state, index), cause }
}
