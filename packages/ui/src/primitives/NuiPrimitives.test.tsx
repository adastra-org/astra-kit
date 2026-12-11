import { afterEach, beforeEach, describe, expect, test } from 'bun:test'
import { clearNuiMocks, emitPrimitive, mockNui } from '@adastrarp/nui'
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { NuiPrimitives } from './NuiPrimitives'

let root: Root | null = null
let host: HTMLElement
let sent: [string, unknown][] = []
const EVENTS = [
  'menu:select',
  'menu:change',
  'menu:close',
  'radial:select',
  'radial:close',
  'alert:result',
  'input:result',
]

beforeEach(() => {
  sent = []
  clearNuiMocks()
  // El blur del mundo es de Lua: acá se responde y se ignora (si no, `fetchNui` loguea cada llamada).
  mockNui('adastra:screenblur', () => ({}))
  for (const e of EVENTS)
    mockNui(e, (d: unknown) => {
      sent.push([e, d])
      return {}
    })
})
afterEach(() => {
  act(() => root?.unmount())
  root = null
  document.body.innerHTML = ''
  delete (window as { matchMedia?: unknown }).matchMedia
})
function mount(node: React.ReactNode) {
  host = document.createElement('div')
  document.body.append(host)
  root = createRoot(host)
  act(() => root!.render(node))
}
const wait = (ms: number) =>
  act(() => new Promise<void>((r) => setTimeout(r, ms)))
const events = (name: string) =>
  sent.filter(([e]) => e === name).map(([, d]) => d)
const menu = () => host.querySelector('[data-adastra="ListMenu"]')
const rows = () => [...host.querySelectorAll('[data-index]')]
const press = (key: 'up' | 'down' | 'left' | 'right' | 'enter' | 'back') =>
  act(async () => emitPrimitive('menu:key', { key }))

const menuData = {
  id: 'garage',
  title: 'Garaje',
  items: [
    { id: 'open', label: 'Abrir' },
    { id: 'color', label: 'Color', values: ['Rojo', 'Azul'] },
    { id: 'lights', label: 'Luces', checked: false },
  ],
}

describe('<NuiPrimitives> menú de lista', () => {
  test('menu:open lo muestra a la izquierda, sin blur ni scrim', async () => {
    mount(<NuiPrimitives />)
    expect(menu()).toBeNull()
    await act(async () => emitPrimitive('menu:open', menuData))
    expect(menu()).not.toBeNull()
    expect(rows()).toHaveLength(3)
    const wrapper = host.querySelector<HTMLElement>('[data-adastra="Reveal"]')!
    expect(wrapper.className).toContain('left-6')
    expect(wrapper.className).toContain('z-40')
    expect(host.querySelector('[data-adastra="Dialog"]')).toBeNull()
    await wait(300)
  })

  test('menu:key mueve, cambia valores y elige; Lua recibe change, select y close(select)', async () => {
    mount(<NuiPrimitives />)
    await act(async () => emitPrimitive('menu:open', menuData))
    await wait(300)
    await press('down')
    await press('right')
    await press('enter')
    expect(events('menu:change')).toEqual([
      { id: 'garage', index: 1, itemId: 'color', valueIndex: 0, cause: 'move' },
      {
        id: 'garage',
        index: 1,
        itemId: 'color',
        valueIndex: 1,
        cause: 'value',
      },
    ])
    expect(events('menu:select')).toEqual([
      { id: 'garage', index: 1, itemId: 'color', valueIndex: 1 },
    ])
    expect(events('menu:close')).toEqual([{ id: 'garage', reason: 'select' }])
  })

  test('después de cerrarse, las teclas ya no llegan ni vuelven a avisar', async () => {
    mount(<NuiPrimitives />)
    await act(async () => emitPrimitive('menu:open', menuData))
    await wait(300)
    await press('enter')
    expect(events('menu:close')).toHaveLength(1)
    await press('enter')
    await press('back')
    expect(events('menu:select')).toHaveLength(1)
    expect(events('menu:close')).toHaveLength(1)
  })

  test('back cierra con `back` y una casilla no cierra', async () => {
    mount(<NuiPrimitives />)
    await act(async () => emitPrimitive('menu:open', menuData))
    await wait(300)
    await press('up') // da la vuelta a la casilla
    await press('enter')
    expect(events('menu:change').at(-1)).toEqual({
      id: 'garage',
      index: 2,
      itemId: 'lights',
      checked: true,
      cause: 'check',
    })
    expect(events('menu:close')).toEqual([])
    await press('back')
    expect(events('menu:close')).toEqual([{ id: 'garage', reason: 'back' }])
  })

  test('menu:close desde Lua oculta el menú y no avisa de vuelta; las teclas ya no llegan', async () => {
    mount(<NuiPrimitives />)
    await act(async () => emitPrimitive('menu:close'))
    await act(async () => emitPrimitive('menu:open', menuData))
    await wait(300)
    await act(async () => emitPrimitive('menu:close'))
    await act(async () => emitPrimitive('menu:close'))
    await press('enter')
    expect(events('menu:close')).toEqual([])
    expect(events('menu:select')).toEqual([])
  })

  test('un menu:open con el mismo id reinicia el menú', async () => {
    mount(<NuiPrimitives />)
    await act(async () => emitPrimitive('menu:open', menuData))
    await wait(300)
    await press('down')
    await act(async () =>
      emitPrimitive('menu:open', { ...menuData, startIndex: 2 }),
    )
    await wait(50)
    expect(
      rows().findIndex((r) => r.getAttribute('data-active') !== null),
    ).toBe(2)
  })

  test('canClose: false: back no cierra', async () => {
    mount(<NuiPrimitives />)
    await act(async () =>
      emitPrimitive('menu:open', { ...menuData, canClose: false }),
    )
    await wait(300)
    await press('back')
    expect(events('menu:close')).toEqual([])
  })
})

describe('<NuiPrimitives> radial keepOpen', () => {
  const radial = {
    id: 'r',
    items: [
      { id: 'luces', label: 'Luces', keepOpen: true },
      { id: 'saludar', label: 'Saludar' },
    ],
  }
  const orb = (label: string) =>
    host.querySelector<HTMLElement>(`[data-orb][aria-label="${label}"]`)!

  test('un ítem keepOpen avisa radial:select y el radial sigue abierto', async () => {
    mount(<NuiPrimitives />)
    await act(async () => emitPrimitive('radial:open', radial))
    await wait(300)
    await act(async () => orb('Luces').click())
    expect(events('radial:select')).toEqual([{ id: 'r', path: ['luces'] }])
    expect(orb('Saludar')).not.toBeNull()
    await act(async () => orb('Luces').click())
    expect(events('radial:select')).toHaveLength(2)
    expect(orb('Luces')).not.toBeNull()
  })
})

describe('<NuiPrimitives> alert y input', () => {
  test('alert:open con timeout responde `timeout` a Lua', async () => {
    mount(<NuiPrimitives />)
    await act(async () =>
      emitPrimitive('alert:open', { id: 'a', title: 'T', timeout: 40 }),
    )
    await wait(150)
    expect(events('alert:result')).toEqual([{ id: 'a', result: 'timeout' }])
  })

  test('el input recibe el mapa de íconos del host', async () => {
    mount(<NuiPrimitives icons={{ lock: <svg data-testid="lock" /> }} />)
    await act(async () =>
      emitPrimitive('input:open', {
        id: 'i',
        title: 'T',
        fields: [{ id: 'pin', type: 'text', label: 'PIN', icon: 'lock' }],
      }),
    )
    await wait(300)
    expect(host.querySelector('[data-testid="lock"]')).not.toBeNull()
  })

  test('notify:show y textui:show usan el mapa de íconos', async () => {
    mount(<NuiPrimitives icons={{ car: <svg data-testid="car" /> }} />)
    await act(async () =>
      emitPrimitive('textui:show', { icon: 'car', text: 'Garaje' }),
    )
    await act(async () =>
      emitPrimitive('notify:show', { description: 'Hola', icon: 'car' }),
    )
    await wait(300)
    expect(host.querySelectorAll('[data-testid="car"]')).toHaveLength(2)
  })
})
