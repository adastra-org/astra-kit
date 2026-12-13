import { afterEach, describe, expect, test } from 'bun:test'
import type {
  ListMenuChangeEvent,
  ListMenuCloseReason,
  ListMenuData,
  ListMenuEvent,
} from '@adastrarp/nui'
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { ListMenu } from './ListMenu'
import {
  LIST_MENU_KEYS,
  changeEvent,
  clampIndex,
  initState,
  itemEvent,
  keyAction,
  wrapIndex,
} from './listMenuLogic'
import { progressOf } from './shared'

describe('listMenuLogic', () => {
  test('clampIndex y wrapIndex', () => {
    expect(clampIndex(5, 3)).toBe(2)
    expect(clampIndex(-2, 3)).toBe(0)
    expect(clampIndex(0, 0)).toBe(-1)
    expect(wrapIndex(2, 1, 3)).toBe(0)
    expect(wrapIndex(0, -1, 3)).toBe(2)
    expect(wrapIndex(1, 1, 3)).toBe(2)
    expect(wrapIndex(0, 1, 0)).toBe(-1)
  })

  test('keyAction: las seis teclas del contrato más Escape', () => {
    for (const [k, key] of Object.entries(LIST_MENU_KEYS))
      expect(keyAction(key)).toBe(k as never)
    expect(keyAction('Escape')).toBe('escape')
    expect(keyAction('a')).toBeNull()
  })

  test('initState: startIndex y defaultIndex acotados; las casillas parten de `checked`', () => {
    const state = initState({
      id: 'm',
      title: 'T',
      startIndex: 99,
      items: [
        { id: 'a', label: 'A', values: ['x', 'y', 'z'], defaultIndex: 7 },
        { id: 'b', label: 'B', values: ['x', 'y'], defaultIndex: 1 },
        { id: 'c', label: 'C', checked: true },
        { id: 'd', label: 'D' },
      ],
    })
    expect(state.index).toBe(3)
    expect(state.values).toEqual([2, 1, -1, -1])
    expect(state.checks).toEqual([false, false, true, false])
    expect(initState({ id: 'm', title: 'T', items: [] }).index).toBe(-1)
    expect(
      initState({
        id: 'm',
        title: 'T',
        startIndex: '1' as never,
        items: [
          { id: 'a', label: 'A' },
          { id: 'b', label: 'B' },
        ],
      }).index,
    ).toBe(1)
  })

  test('itemEvent: valueIndex solo con values y checked solo en casillas', () => {
    const items = [
      { id: 'a', label: 'A', values: ['x', 'y'] },
      { id: 'b', label: 'B', checked: false },
      { id: 'c', label: 'C' },
    ]
    const state = {
      index: 0,
      values: [1, -1, -1],
      checks: [false, true, false],
    }
    expect(itemEvent('m', items, state, 0)).toEqual({
      id: 'm',
      index: 0,
      itemId: 'a',
      valueIndex: 1,
    })
    expect(itemEvent('m', items, state, 1)).toEqual({
      id: 'm',
      index: 1,
      itemId: 'b',
      checked: true,
    })
    expect(itemEvent('m', items, state, 2)).toEqual({
      id: 'm',
      index: 2,
      itemId: 'c',
    })
  })

  test('changeEvent suma la causa al evento del ítem', () => {
    const items = [{ id: 'a', label: 'A', values: ['x', 'y'] }]
    const state = { index: 0, values: [1], checks: [false] }
    expect(changeEvent('m', items, state, 0, 'value')).toEqual({
      id: 'm',
      index: 0,
      itemId: 'a',
      valueIndex: 1,
      cause: 'value',
    })
  })

  test('progressOf acota 0 a 100 y descarta lo que no es número', () => {
    expect(progressOf(50.4)).toBe(50)
    expect(progressOf(-3)).toBe(0)
    expect(progressOf(140)).toBe(100)
    expect(progressOf('70')).toBe(70)
    expect(progressOf(undefined)).toBeNull()
    expect(progressOf('x')).toBeNull()
  })
})

// --- Componente --------------------------------------------------------------------------------------------------------

let root: Root | null = null
let host: HTMLElement
const selected: ListMenuEvent[] = []
const changed: ListMenuChangeEvent[] = []
const closed: ListMenuCloseReason[] = []

function mount(data: ListMenuData, icons?: Record<string, React.ReactNode>) {
  selected.length = 0
  changed.length = 0
  closed.length = 0
  host = document.createElement('div')
  document.body.append(host)
  root = createRoot(host)
  act(() =>
    root!.render(
      <ListMenu
        data={data}
        icons={icons}
        onSelect={(e) => selected.push(e)}
        onChange={(e) => changed.push(e)}
        onClose={(r) => closed.push(r)}
      />,
    ),
  )
}
afterEach(() => {
  act(() => root?.unmount())
  root = null
  document.body.innerHTML = ''
})
/** Una tecla como la reenvía Lua: `keydown` en `window`. */
const key = (k: string, target: EventTarget = window) =>
  act(() => {
    target.dispatchEvent(
      new KeyboardEvent('keydown', { key: k, bubbles: true }),
    )
  })
const rows = () => [...host.querySelectorAll<HTMLElement>('[data-index]')]
const active = () =>
  rows().findIndex((r) => r.getAttribute('data-active') !== null)

const data: ListMenuData = {
  id: 'garage',
  title: 'Garaje',
  items: [
    { id: 'open', label: 'Abrir', description: 'Sale por la puerta' },
    {
      id: 'color',
      label: 'Color',
      values: ['Rojo', { label: 'Azul', description: 'Metalizado' }, 'Verde'],
    },
    { id: 'lights', label: 'Luces', checked: false },
    { id: 'stay', label: 'Revisar', close: false, progress: 40 },
    { id: 'last', label: 'Salir' },
  ],
}

describe('<ListMenu>', () => {
  test('menu con ítems, título, contador y la selección inicial', () => {
    mount(data)
    const menu = host.querySelector('[role="menu"]')!
    expect(menu.getAttribute('aria-label')).toBe('Garaje')
    expect(host.querySelector('h2')!.textContent).toBe('Garaje')
    expect(rows().map((r) => r.getAttribute('role'))).toEqual([
      'menuitem',
      'menuitem',
      'menuitemcheckbox',
      'menuitem',
      'menuitem',
    ])
    expect(host.textContent).toContain('1 / 5')
    expect(active()).toBe(0)
    expect(menu.getAttribute('aria-activedescendant')).toBe(rows()[0]!.id)
    // no es modal: sin aria-modal, sin scrim
    expect(menu.getAttribute('aria-modal')).toBeNull()
    expect(host.querySelector('[data-adastra="Dialog"]')).toBeNull()
  })

  test('startIndex arranca la selección donde se pide', () => {
    mount({ ...data, startIndex: 3 })
    expect(active()).toBe(3)
    expect(host.textContent).toContain('4 / 5')
  })

  test('toma el foco al abrir, con foco visible y sin atrapar Tab', () => {
    mount(data)
    const menu = host.querySelector<HTMLElement>('[role="menu"]')!
    expect(document.activeElement).toBe(menu)
    expect(menu.className).toContain('focus-visible:outline-focus')
    expect(rows().every((r) => r.tabIndex === -1)).toBe(true)
  })

  test('altura máxima de ~8 filas con scroll', () => {
    mount(data)
    const scroller = host.querySelector<HTMLElement>('.overflow-y-auto')!
    expect(scroller.style.maxHeight).toBe('392px')
  })

  test('↓ ↑ mueven y dan la vuelta; cada movimiento avisa menu:change', async () => {
    mount(data)
    await key('ArrowDown')
    expect(active()).toBe(1)
    await key('ArrowUp')
    await key('ArrowUp') // da la vuelta al final
    expect(active()).toBe(4)
    await key('ArrowDown') // y al principio
    expect(active()).toBe(0)
    expect(changed.map((e) => e.index)).toEqual([1, 0, 4, 0])
    expect(changed[0]).toEqual({
      id: 'garage',
      index: 1,
      itemId: 'color',
      valueIndex: 0,
      cause: 'move',
    })
    expect(changed.every((e) => e.cause === 'move')).toBe(true)
    expect(selected).toEqual([])
  })

  test('las teclas reales con el foco en el menú funcionan igual', async () => {
    mount(data)
    await key('ArrowDown', document.activeElement!)
    expect(active()).toBe(1)
  })

  test('← → recorren los valores, dan la vuelta y cambian la descripción', async () => {
    mount({ ...data, startIndex: 1 })
    expect(rows()[1]!.textContent).toContain('Rojo')
    expect(rows()[1]!.textContent).toContain('valor 1 de 3')
    await key('ArrowRight')
    expect(rows()[1]!.textContent).toContain('Azul')
    expect(rows()[1]!.textContent).toContain('Metalizado')
    await key('ArrowRight')
    await key('ArrowRight') // da la vuelta
    expect(rows()[1]!.textContent).toContain('Rojo')
    await key('ArrowLeft')
    expect(rows()[1]!.textContent).toContain('Verde')
    expect(changed.map((e) => e.valueIndex)).toEqual([1, 2, 0, 2])
    expect(changed.every((e) => e.cause === 'value')).toBe(true)
    expect(changed.every((e) => e.itemId === 'color' && e.index === 1)).toBe(
      true,
    )
  })

  test('defaultIndex fija el valor inicial; ← → en un ítem sin values no hace nada', async () => {
    mount({
      ...data,
      items: [
        { id: 'a', label: 'A', values: ['x', 'y'], defaultIndex: 1 },
        { id: 'b', label: 'B' },
      ],
    })
    expect(rows()[0]!.textContent).toContain('y')
    await key('ArrowDown')
    await key('ArrowRight')
    await key('ArrowLeft')
    expect(changed.map((e) => e.index)).toEqual([1])
  })

  test('los valores se muestran como ‹ valor › con números tabulares', () => {
    mount({ ...data, startIndex: 1 })
    const row = rows()[1]!
    expect(row.querySelectorAll('svg')).toHaveLength(2)
    expect(row.querySelector('.tabular-nums')!.textContent).toBe('Rojo')
  })

  test('casilla: Enter la alterna, avisa menu:change con checked y no cierra ni elige', async () => {
    mount({ ...data, startIndex: 2 })
    expect(rows()[2]!.getAttribute('aria-checked')).toBe('false')
    await key('Enter')
    expect(rows()[2]!.getAttribute('aria-checked')).toBe('true')
    await key('Enter')
    expect(rows()[2]!.getAttribute('aria-checked')).toBe('false')
    expect(changed).toEqual([
      {
        id: 'garage',
        index: 2,
        itemId: 'lights',
        checked: true,
        cause: 'check',
      },
      {
        id: 'garage',
        index: 2,
        itemId: 'lights',
        checked: false,
        cause: 'check',
      },
    ])
    expect(selected).toEqual([])
    expect(closed).toEqual([])
  })

  test('la casilla usa la misma caja que los campos', () => {
    mount({ ...data, startIndex: 2 })
    expect(rows()[2]!.querySelector('[data-checked]')).toBeNull()
    expect(rows()[2]!.querySelector('.rounded-lg.border-2')).not.toBeNull()
  })

  test('Enter elige: avisa menu:select con el valor y cierra con `select`', async () => {
    mount({ ...data, startIndex: 1 })
    await key('ArrowRight')
    await key('Enter')
    expect(selected).toEqual([
      { id: 'garage', index: 1, itemId: 'color', valueIndex: 1 },
    ])
    expect(closed).toEqual(['select'])
  })

  test('close: false elige sin cerrar', async () => {
    mount({ ...data, startIndex: 3 })
    await key('Enter')
    expect(selected.map((e) => e.itemId)).toEqual(['stay'])
    expect(closed).toEqual([])
  })

  test('Escape y Backspace cierran con su razón', async () => {
    mount(data)
    await key('Escape')
    await key('Backspace')
    expect(closed).toEqual(['escape', 'back'])
  })

  test('canClose: false ignora Escape y Backspace pero sigue eligiendo', async () => {
    mount({ ...data, canClose: false })
    await key('Escape')
    await key('Backspace')
    expect(closed).toEqual([])
    await key('Enter')
    expect(closed).toEqual(['select'])
  })

  test('click en una fila la selecciona y la elige', async () => {
    mount(data)
    await act(async () => rows()[4]!.click())
    expect(changed.map((e) => e.index)).toEqual([4])
    expect(selected.map((e) => e.itemId)).toEqual(['last'])
    expect(closed).toEqual(['select'])
  })

  test('menu:select no lleva `cause`', async () => {
    mount({ ...data, startIndex: 4 })
    await key('Enter')
    expect(selected[0]).toEqual({ id: 'garage', index: 4, itemId: 'last' })
  })

  test('los chevrones cambian el valor sin elegir', async () => {
    mount({ ...data, startIndex: 1 })
    const [prev, next] = rows()[1]!.querySelectorAll<HTMLElement>(
      '[aria-hidden]:has(svg)',
    )
    await act(async () => next!.click())
    await act(async () => next!.click())
    await act(async () => prev!.click())
    expect(changed.map((e) => e.valueIndex)).toEqual([1, 2, 1])
    expect(selected).toEqual([])
  })

  test('mover el puntero selecciona; un puntero quieto (movimiento falso tras un scroll) no', async () => {
    mount(data)
    const move = (el: Element, x: number, y: number) =>
      act(() => {
        el.dispatchEvent(
          new MouseEvent('pointermove', {
            bubbles: true,
            clientX: x,
            clientY: y,
          }),
        )
      })
    await move(rows()[2]!, 10, 10)
    expect(active()).toBe(2)
    await key('ArrowUp') // el teclado manda: vuelve a 1
    expect(active()).toBe(1)
    await move(rows()[3]!, 10, 10) // mismo punto: ignorado
    expect(active()).toBe(1)
    await move(rows()[3]!, 11, 10)
    expect(active()).toBe(3)
  })

  test('ignora las teclas de un campo de texto o de un diálogo modal', async () => {
    mount(data)
    const input = document.createElement('input')
    const modal = document.createElement('div')
    modal.setAttribute('aria-modal', 'true')
    const inner = document.createElement('button')
    modal.append(inner)
    document.body.append(input, modal)
    await key('ArrowDown', input)
    await key('ArrowDown', inner)
    expect(active()).toBe(0)
    expect(changed).toEqual([])
  })

  test('una tecla ya atendida (defaultPrevented) no mueve el menú', async () => {
    mount(data)
    await act(async () => {
      const e = new KeyboardEvent('keydown', {
        key: 'ArrowDown',
        cancelable: true,
      })
      e.preventDefault()
      window.dispatchEvent(e)
    })
    expect(active()).toBe(0)
  })

  test('el progreso dibuja la barra y el número', () => {
    mount(data)
    const row = rows()[3]!
    expect(row.textContent).toContain('40 %')
    expect(
      row.querySelector<HTMLElement>('[style*="width"]')!.style.width,
    ).toBe('40%')
    expect(rows()[0]!.querySelector('[style*="width"]')).toBeNull()
  })

  test('el ícono sale del mapa; la descripción del ítem se muestra', () => {
    mount(
      {
        ...data,
        items: [
          { id: 'a', label: 'Auto', icon: 'car', description: 'Detalle' },
        ],
      },
      { car: <svg data-testid="car" /> },
    )
    expect(rows()[0]!.querySelector('[data-testid="car"]')).not.toBeNull()
    expect(rows()[0]!.textContent).toContain('Detalle')
  })

  test('un menú vacío no rompe con ninguna tecla', async () => {
    mount({ id: 'e', title: 'Vacío', items: [] })
    for (const k of Object.values(LIST_MENU_KEYS)) await key(k)
    expect(selected).toEqual([])
    expect(changed).toEqual([])
    expect(rows()).toHaveLength(0)
  })

  test('un solo ítem: ↑ ↓ no emiten cambios', async () => {
    mount({ id: 'o', title: 'Uno', items: [{ id: 'a', label: 'A' }] })
    await key('ArrowDown')
    await key('ArrowUp')
    expect(changed).toEqual([])
  })
})
