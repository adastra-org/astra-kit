import type {
  ListMenuChangeEvent,
  ListMenuCloseReason,
  ListMenuData,
  ListMenuEvent,
} from '@adastrarp/nui'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { motion, useReducedMotion } from 'motion/react'
import {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type PointerEvent,
} from 'react'
import { cx } from '../cx'
import { Surface } from '../Surface'
import { CheckMark } from './fields'
import {
  LIST_PADDING,
  ROW_GAP,
  ROW_HEIGHT,
  VISIBLE_ROWS,
  changeEvent,
  initState,
  itemEvent,
  keyAction,
  valueDescription,
  valueLabel,
  wrapIndex,
  type ListMenuState,
} from './listMenuLogic'
import { progressOf, useLatest, type IconMap } from './shared'

export interface ListMenuProps {
  data: ListMenuData
  /** Elegir un ítem (Enter / click). No suena en una casilla: esa avisa con `onChange`. */
  onSelect: (event: ListMenuEvent) => void
  /** Cambió la selección (`move`), el valor de `values` (`value`, ← →) o una casilla (`check`). */
  onChange: (event: ListMenuChangeEvent) => void
  /** `select` llega después de `onSelect` cuando el ítem cierra el menú. Quien lo monta lo oculta. */
  onClose: (reason: ListMenuCloseReason) => void
  icons?: IconMap
}

// Spring `snappy` del DS (k 320, c 24, m 1): la selección que se desliza entre filas.
const SNAPPY = { type: 'spring', stiffness: 320, damping: 24, mass: 1 } as const

/** Altura máxima de la lista: `VISIBLE_ROWS` filas simples con su separación y el padding. */
const MAX_HEIGHT =
  VISIBLE_ROWS * ROW_HEIGHT + (VISIBLE_ROWS - 1) * ROW_GAP + LIST_PADDING * 2

/** ¿La tecla es de un campo de texto, un select o un diálogo modal? Entonces no es del menú. */
const isForeign = (target: EventTarget | null): boolean =>
  target instanceof Element &&
  target.closest(
    'input, textarea, select, [contenteditable="true"], [aria-modal="true"]',
  ) !== null

/**
 * Menú de lista (ox_lib `registerMenu` / `showMenu`): panel a la izquierda, sin scrim ni blur ni foco atrapado, porque el
 * jugador sigue controlando el juego. Se maneja con teclado: ↑ ↓ mueven (dan la vuelta), ← → recorren los `values` del
 * ítem (`‹ valor ›`), Enter elige o alterna la casilla, Backspace y Escape cierran si `canClose`. Las teclas se escuchan
 * en `window`: las reales (con el foco en la NUI) y las que Lua reenvía con `menu:key`. Con mouse: hover mueve la
 * selección, click elige y los chevrones cambian el valor. Máximo ~8 filas visibles; la selección siempre queda a la
 * vista (scroll) y se desliza con spring.
 */
export function ListMenu({
  data,
  onSelect,
  onChange,
  onClose,
  icons,
}: ListMenuProps) {
  const items = data.items
  const canClose = data.canClose !== false
  const base = useId()
  const reduce = useReducedMotion()
  const [state, setState] = useState<ListMenuState>(() => initState(data))
  // La tecla puede llegar dos veces antes de un render: el estado se lee de la ref, que se escribe al instante.
  const live = useRef(state)
  const commit = (next: ListMenuState) => {
    live.current = next
    setState(next)
  }

  const root = useRef<HTMLDivElement>(null)
  const scroller = useRef<HTMLDivElement>(null)
  const inner = useRef<HTMLDivElement>(null)
  const lastPointer = useRef('')

  const activate = (index: number) => {
    const item = items[index]
    if (!item) return
    const s = live.current
    if (item.checked !== undefined) {
      const next = {
        ...s,
        checks: s.checks.map((c, k) => (k === index ? !c : c)),
      }
      commit(next)
      onChange(changeEvent(data.id, items, next, index, 'check'))
      return
    }
    onSelect(itemEvent(data.id, items, s, index))
    if (item.close !== false) onClose('select')
  }
  const select = (index: number) => {
    const s = live.current
    if (index === s.index || index < 0) return
    const next = { ...s, index }
    commit(next)
    onChange(changeEvent(data.id, items, next, index, 'move'))
  }
  const scrollValue = (index: number, step: 1 | -1) => {
    const n = items[index]?.values?.length ?? 0
    if (n < 2) return
    const s = live.current
    const next = {
      ...s,
      values: s.values.map((v, k) => (k === index ? wrapIndex(v, step, n) : v)),
    }
    commit(next)
    onChange(changeEvent(data.id, items, next, index, 'value'))
  }

  /** Aplica una tecla del contrato; `true` si el menú la consumió. */
  const press = (
    action: NonNullable<ReturnType<typeof keyAction>>,
  ): boolean => {
    const { index } = live.current
    switch (action) {
      case 'up':
      case 'down':
        if (items.length > 1)
          select(wrapIndex(index, action === 'down' ? 1 : -1, items.length))
        return true
      case 'left':
      case 'right':
        scrollValue(index, action === 'right' ? 1 : -1)
        return true
      case 'enter':
        activate(index)
        return true
      case 'back':
      case 'escape':
        if (!canClose) return false
        onClose(action)
        return true
    }
  }
  const latest = useLatest(press)

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented || isForeign(e.target)) return
      const action = keyAction(e.key)
      if (action && latest.current?.(action)) e.preventDefault()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [latest])

  // Al abrir, el menú toma el teclado real (si la NUI lo tiene) para que Enter no active otro control.
  useEffect(() => {
    root.current?.focus({ preventScroll: true })
  }, [])

  // La selección: mide la fila activa, la desliza con spring y la mantiene a la vista dentro del scroll.
  const [box, setBox] = useState({ y: 0, h: 0, instant: true })
  useLayoutEffect(() => {
    const row = inner.current?.querySelector<HTMLElement>(
      `[data-index="${state.index}"]`,
    )
    if (!row) return
    setBox((b) =>
      b.y === row.offsetTop && b.h === row.offsetHeight && !b.instant
        ? b
        : { y: row.offsetTop, h: row.offsetHeight, instant: b.h === 0 },
    )
    const sc = scroller.current
    if (!sc) return
    const top = row.offsetTop - LIST_PADDING
    const bottom = row.offsetTop + row.offsetHeight + LIST_PADDING
    if (top < sc.scrollTop) sc.scrollTop = top
    else if (bottom > sc.scrollTop + sc.clientHeight)
      sc.scrollTop = bottom - sc.clientHeight
  }, [state, items.length])

  const onPointerMove = (e: PointerEvent, index: number) => {
    // El navegador puede lanzar un movimiento falso al terminar un scroll: solo cuenta si el puntero se movió.
    const at = `${e.clientX}/${e.clientY}`
    if (at === lastPointer.current) return
    lastPointer.current = at
    select(index)
  }

  const rowId = (i: number) => `${base}-${i}`
  return (
    <Surface
      ref={root}
      elevated
      role="menu"
      tabIndex={-1}
      aria-label={data.title}
      aria-activedescendant={state.index >= 0 ? rowId(state.index) : undefined}
      data-adastra="ListMenu"
      className="flex w-80 flex-col overflow-hidden focus-visible:outline-2 focus-visible:outline-focus"
    >
      <div className="flex items-baseline justify-between gap-3 border-b border-border px-4 py-3">
        <h2 className="min-w-0 truncate text-h4">{data.title}</h2>
        {items.length > 0 && (
          <span
            aria-hidden
            className="shrink-0 text-caption text-ink-muted tabular-nums"
          >
            {state.index + 1} / {items.length}
          </span>
        )}
      </div>
      <div
        ref={scroller}
        className="overflow-y-auto overscroll-contain motion-safe:scroll-smooth"
        style={{ maxHeight: MAX_HEIGHT }}
      >
        <div
          ref={inner}
          className="relative flex flex-col p-1.5"
          style={{ gap: ROW_GAP }}
        >
          {box.h > 0 && (
            <motion.div
              aria-hidden
              data-selection
              initial={false}
              animate={{ y: box.y, height: box.h }}
              transition={reduce || box.instant ? { duration: 0 } : SNAPPY}
              className="pointer-events-none absolute inset-x-1.5 top-0 rounded-md border border-border-strong bg-surface-overlay"
            />
          )}
          {items.map((item, i) => {
            const active = i === state.index
            const checkbox = item.checked !== undefined
            const vals = item.values ?? []
            const vi = state.values[i] ?? 0
            const current = vals[vi]
            const progress = progressOf(item.progress)
            const icon = item.icon ? icons?.[item.icon] : undefined
            const description = valueDescription(current) ?? item.description
            return (
              <div
                key={item.id}
                id={rowId(i)}
                role={checkbox ? 'menuitemcheckbox' : 'menuitem'}
                aria-checked={checkbox ? state.checks[i] : undefined}
                data-index={i}
                data-active={active || undefined}
                tabIndex={-1}
                onClick={() => {
                  select(i)
                  activate(i)
                }}
                onPointerMove={(e) => onPointerMove(e, i)}
                style={{ minHeight: ROW_HEIGHT }}
                className="relative flex cursor-pointer items-center gap-3 rounded-md px-3 py-2 text-left text-body text-ink"
              >
                {icon && (
                  <span
                    aria-hidden
                    className="shrink-0 text-ink-muted [&_svg]:size-5"
                  >
                    {icon}
                  </span>
                )}
                <span className="min-w-0 flex-1">
                  <span className="flex items-baseline justify-between gap-3">
                    <span className="block min-w-0 truncate text-label">
                      {item.label}
                    </span>
                    {progress !== null && (
                      <span className="shrink-0 text-caption text-ink-muted tabular-nums">
                        {progress} %
                      </span>
                    )}
                  </span>
                  {progress !== null && (
                    <span
                      aria-hidden
                      className="mt-1.5 block h-1 overflow-hidden rounded-full bg-surface-sunken"
                    >
                      <span
                        className="block h-full rounded-full bg-accent-fill"
                        style={{ width: `${progress}%` }}
                      />
                    </span>
                  )}
                  {description && (
                    <span className="block text-body-sm text-ink-muted">
                      {description}
                    </span>
                  )}
                </span>
                {checkbox && <CheckMark on={state.checks[i] === true} />}
                {vals.length > 0 && (
                  <span className="flex shrink-0 items-center gap-0.5 text-label">
                    <span
                      aria-hidden
                      onClick={(e) => {
                        e.stopPropagation()
                        select(i)
                        scrollValue(i, -1)
                      }}
                      className={cx(
                        'grid size-6 place-items-center rounded-full hover:bg-surface-overlay',
                        active ? 'text-ink' : 'text-ink-muted',
                      )}
                    >
                      <ChevronLeft size={16} />
                    </span>
                    <span className="sr-only">
                      valor {vi + 1} de {vals.length}:{' '}
                    </span>
                    <span className="max-w-28 min-w-10 truncate text-center tabular-nums">
                      {valueLabel(current)}
                    </span>
                    <span
                      aria-hidden
                      onClick={(e) => {
                        e.stopPropagation()
                        select(i)
                        scrollValue(i, 1)
                      }}
                      className={cx(
                        'grid size-6 place-items-center rounded-full hover:bg-surface-overlay',
                        active ? 'text-ink' : 'text-ink-muted',
                      )}
                    >
                      <ChevronRight size={16} />
                    </span>
                  </span>
                )}
              </div>
            )
          })}
        </div>
      </div>
    </Surface>
  )
}
