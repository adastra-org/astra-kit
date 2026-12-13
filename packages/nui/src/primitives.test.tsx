import { afterEach, beforeEach, describe, expect, mock, test } from 'bun:test'
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import {
  callbackPrimitive,
  clearNuiMocks,
  emitPrimitive,
  mockNui,
  normalizeNotify,
  normalizeProgress,
  normalizeSkillCheck,
  usePrimitiveEvent,
} from './index'

let root: Root | null = null
beforeEach(() => clearNuiMocks())
afterEach(() => {
  act(() => root?.unmount())
  root = null
  document.body.innerHTML = ''
})

describe('mensajes Lua -> UI', () => {
  test('emitPrimitive entrega { action, data } al hook tipado', () => {
    const got: unknown[] = []
    function Probe() {
      usePrimitiveEvent('notify:show', (d) => got.push(d))
      return null
    }
    const host = document.createElement('div')
    document.body.append(host)
    root = createRoot(host)
    act(() => root!.render(<Probe />))
    act(() => emitPrimitive('notify:show', { description: 'Listo' }))
    act(() => emitPrimitive('notify:dismiss', { id: 'x' }))
    expect(got).toEqual([{ description: 'Listo' }])
  })

  test('acciones sin datos no piden argumento', () => {
    const seen: unknown[] = []
    const on = (e: MessageEvent) => seen.push(e.data)
    window.addEventListener('message', on)
    emitPrimitive('textui:hide')
    window.removeEventListener('message', on)
    expect(seen).toEqual([{ action: 'textui:hide', data: undefined }])
  })
})

describe('callbacks UI -> Lua', () => {
  test('callbackPrimitive llama fetchNui con el evento y el cuerpo tipados', async () => {
    const handler = mock((_d: unknown) => ({}))
    mockNui('alert:result', handler)
    callbackPrimitive('alert:result', { id: 'a', result: 'confirm' })
    await Promise.resolve()
    expect(handler).toHaveBeenCalledWith({ id: 'a', result: 'confirm' })
  })

  test('un callback que falla no tira la UI', async () => {
    const err = mock(() => {})
    const real = console.error
    console.error = err
    mockNui('progress:end', () => {
      throw new Error('boom')
    })
    callbackPrimitive('progress:end', { id: 'p', status: 'completed' })
    await new Promise((r) => setTimeout(r, 0))
    console.error = real
    expect(err).toHaveBeenCalled()
  })
})

describe('normalización', () => {
  test('notify: defaults, tipo inválido y duración como string', () => {
    const n = normalizeNotify({ description: 'hola' })
    expect(n).toMatchObject({ type: 'info', duration: 4000 })
    expect(n.id).toMatch(/^notify-\d+$/)
    expect(
      normalizeNotify({ description: 'x', type: 'otro' as never }).type,
    ).toBe('info')
    expect(
      normalizeNotify({ description: 'x', duration: '1500' as never }).duration,
    ).toBe(1500)
    expect(normalizeNotify({ description: 'x', duration: -5 }).duration).toBe(0)
    expect(normalizeNotify({ id: 'k', description: 'x' }).id).toBe('k')
  })

  test('progress: duración mínima, cancelKey en minúscula, kind válido', () => {
    expect(normalizeProgress({ id: 'p', duration: 0 }).duration).toBe(50)
    expect(
      normalizeProgress({ id: 'p', duration: 1, cancelKey: 'X' }).cancelKey,
    ).toBe('x')
    expect(normalizeProgress({ id: 'p', duration: 1 })).toMatchObject({
      kind: 'bar',
      canCancel: false,
      cancelKey: 'x',
    })
    expect(
      normalizeProgress({ id: 'p', duration: 1, kind: 'circle' }).kind,
    ).toBe('circle')
  })

  test('skillcheck: rondas y teclas por defecto, descarta dificultades inválidas', () => {
    expect(normalizeSkillCheck({ id: 's' })).toEqual({
      id: 's',
      rounds: ['easy'],
      keys: ['e'],
    })
    expect(
      normalizeSkillCheck({
        id: 's',
        rounds: ['hard', 'nope' as never, 'easy'],
        keys: ['W', 'A'],
      }),
    ).toEqual({ id: 's', rounds: ['hard', 'easy'], keys: ['w', 'a'] })
  })
})

describe('normalización: campos nuevos', () => {
  test('notify: icon como texto, omitido si falta', () => {
    expect(normalizeNotify({ description: 'x', icon: 'car' }).icon).toBe('car')
    expect(normalizeNotify({ description: 'x' }).icon).toBeUndefined()
  })

  test('skillcheck: acepta rondas a medida, coacciona números y descarta las inválidas', () => {
    expect(
      normalizeSkillCheck({
        id: 's',
        rounds: [
          'easy',
          { areaSize: 40, speedMultiplier: 1.5 },
          { areaSize: '30' as never, speedMultiplier: '2' as never },
          { areaSize: 0, speedMultiplier: 1 },
          { areaSize: 20 } as never,
          null as never,
          'nope' as never,
        ],
      }).rounds,
    ).toEqual([
      'easy',
      { areaSize: 40, speedMultiplier: 1.5 },
      { areaSize: 30, speedMultiplier: 2 },
    ])
    // si no queda ninguna válida, easy
    expect(
      normalizeSkillCheck({
        id: 's',
        rounds: [{ areaSize: -1, speedMultiplier: 1 }],
      }).rounds,
    ).toEqual(['easy'])
  })
})

describe('menú de lista: contrato', () => {
  test('menu:open, menu:key y menu:close viajan tipados', () => {
    const got: unknown[] = []
    function Probe() {
      usePrimitiveEvent('menu:open', (d) => got.push(['open', d.id]))
      usePrimitiveEvent('menu:key', (d) => got.push(['key', d.key]))
      usePrimitiveEvent('menu:close', () => got.push(['close']))
      return null
    }
    const host = document.createElement('div')
    document.body.append(host)
    root = createRoot(host)
    act(() => root!.render(<Probe />))
    act(() =>
      emitPrimitive('menu:open', {
        id: 'm',
        title: 'T',
        items: [{ id: 'a', label: 'A', values: ['x', { label: 'y' }] }],
      }),
    )
    act(() => emitPrimitive('menu:key', { key: 'enter' }))
    act(() => emitPrimitive('menu:close'))
    expect(got).toEqual([['open', 'm'], ['key', 'enter'], ['close']])
  })

  test('los callbacks del menú y el resultado timeout de la alerta llegan a Lua', async () => {
    const seen: [string, unknown][] = []
    for (const e of [
      'menu:select',
      'menu:change',
      'menu:close',
      'alert:result',
    ])
      mockNui(e, (d: unknown) => {
        seen.push([e, d])
        return {}
      })
    callbackPrimitive('menu:select', {
      id: 'm',
      index: 0,
      itemId: 'a',
      valueIndex: 1,
    })
    callbackPrimitive('menu:change', {
      id: 'm',
      index: 1,
      itemId: 'b',
      checked: true,
      cause: 'check',
    })
    callbackPrimitive('menu:close', { id: 'm', reason: 'escape' })
    callbackPrimitive('alert:result', { id: 'a', result: 'timeout' })
    await Promise.resolve()
    expect(seen.map(([e]) => e)).toEqual([
      'menu:select',
      'menu:change',
      'menu:close',
      'alert:result',
    ])
    expect(seen[3]![1]).toEqual({ id: 'a', result: 'timeout' })
  })
})
