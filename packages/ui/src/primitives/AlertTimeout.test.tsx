import { afterEach, describe, expect, test } from 'bun:test'
import type { AlertResult } from '@adastrarp/nui'
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { Alert, type AlertProps } from './Alert'
import { timeoutMs } from './shared'

let root: Root | null = null
let host: HTMLElement
function mount(data: AlertProps['data'], out: AlertResult[]) {
  host = document.createElement('div')
  document.body.append(host)
  root = createRoot(host)
  act(() => root!.render(<Alert data={data} onResult={(r) => out.push(r)} />))
}
function unmount() {
  act(() => root?.unmount())
  root = null
  document.body.innerHTML = ''
}
afterEach(unmount)
const wait = (ms: number) =>
  act(() => new Promise<void>((r) => setTimeout(r, ms)))
const confirm = () =>
  act(async () =>
    [...host.querySelectorAll('button')]
      .find((b) => b.textContent === 'Aceptar')!
      .click(),
  )
const timer = () => host.querySelector('[data-adastra="AlertTimer"]')

describe('timeoutMs', () => {
  test('solo acepta milisegundos positivos y finitos', () => {
    expect(timeoutMs(500)).toBe(500)
    expect(timeoutMs('300')).toBe(300)
    for (const bad of [undefined, null, 0, -1, 'abc', NaN, Infinity, {}])
      expect(timeoutMs(bad)).toBeNull()
  })
})

describe('<Alert> con timeout', () => {
  test('al vencer cierra con `timeout`, una sola vez, y muestra la barra y el aviso para lectores', async () => {
    const out: AlertResult[] = []
    mount({ id: 'a', title: 'T', timeout: 40 }, out)
    expect(timer()).not.toBeNull()
    expect(host.querySelector('.sr-only')!.textContent).toContain(
      'Se cierra sola en 1 segundos',
    )
    expect(out).toEqual([])
    await wait(120)
    expect(out).toEqual(['timeout'])
    await wait(80)
    expect(out).toEqual(['timeout'])
  })

  test('responder antes cancela el temporizador', async () => {
    const out: AlertResult[] = []
    mount({ id: 'a', title: 'T', timeout: 60 }, out)
    await confirm()
    unmount()
    await wait(120)
    expect(out).toEqual(['confirm'])
  })

  test('sin timeout, o inválido, no hay barra ni cierre', async () => {
    const out: AlertResult[] = []
    for (const timeout of [undefined, 0, -5, 'abc' as never]) {
      mount({ id: 'a', title: 'T', timeout }, out)
      expect(timer()).toBeNull()
      unmount()
    }
    await wait(60)
    expect(out).toEqual([])
  })

  test('un timeout como string se acepta', async () => {
    const out: AlertResult[] = []
    mount({ id: 'a', title: 'T', timeout: '30' as never }, out)
    await wait(100)
    expect(out).toEqual(['timeout'])
  })

  test('Escape sigue cancelando antes del vencimiento', async () => {
    const out: AlertResult[] = []
    mount({ id: 'a', title: 'T', timeout: 5000 }, out)
    await act(async () => {
      document.activeElement!.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }),
      )
    })
    expect(out).toEqual(['cancel'])
  })
})
