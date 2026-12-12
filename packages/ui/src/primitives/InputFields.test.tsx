import { afterEach, describe, expect, test } from 'bun:test'
import type { InputDialogData, InputValue } from '@adastrarp/nui'
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { InputDialog } from './InputDialog'

let root: Root | null = null
let host: HTMLElement
function mount(
  data: InputDialogData,
  onResult: (v: Record<string, InputValue> | null) => void = () => {},
  icons?: Record<string, React.ReactNode>,
) {
  host = document.createElement('div')
  document.body.append(host)
  root = createRoot(host)
  act(() =>
    root!.render(<InputDialog data={data} onResult={onResult} icons={icons} />),
  )
}
afterEach(() => {
  act(() => root?.unmount())
  root = null
  document.body.innerHTML = ''
})
const key = (k: string, shiftKey = false) =>
  act(() => {
    document.activeElement!.dispatchEvent(
      new KeyboardEvent('keydown', { key: k, shiftKey, bubbles: true }),
    )
  })
const click = (el: Element) => act(async () => (el as HTMLElement).click())
const buttons = () => [...host.querySelectorAll('button')]
const byText = (t: string) => buttons().find((b) => b.textContent === t)!
const change = (el: HTMLInputElement | HTMLTextAreaElement, value: string) =>
  act(() => {
    const proto =
      el instanceof HTMLTextAreaElement
        ? HTMLTextAreaElement.prototype
        : HTMLInputElement.prototype
    Object.getOwnPropertyDescriptor(proto, 'value')!.set!.call(el, value)
    el.dispatchEvent(new Event('input', { bubbles: true }))
  })
const field = (name: string) =>
  host.querySelector<HTMLInputElement>(`[name="${name}"]`)!
const slider = () => host.querySelector<HTMLElement>('[role="slider"]')!
const opts = () => [...host.querySelectorAll('[role="option"]')]
/** Alterna una opción de la lista abierta: pointerdown, como el mouse. */
const toggle = (label: string) =>
  act(async () => {
    opts()
      .find((o) => o.textContent === label)!
      .dispatchEvent(new Event('pointerdown', { bubbles: true }))
  })
const search = () => host.querySelector<HTMLInputElement>('[role="searchbox"]')!

const tags = {
  id: 'tags',
  type: 'multi-select' as const,
  label: 'Etiquetas',
  options: [
    { value: 'a', label: 'Árbol' },
    { value: 'b', label: 'Barco' },
    { value: 'c', label: 'Camión' },
  ],
}
const full: InputDialogData = {
  id: 'full',
  title: 'Todo',
  fields: [
    { id: 'bio', type: 'textarea', label: 'Bio', rows: 5, maxLength: 20 },
    {
      id: 'vol',
      type: 'slider',
      label: 'Volumen',
      min: 0,
      max: 10,
      default: 4,
    },
    tags,
    { id: 'at', type: 'time', label: 'Hora' },
    { id: 'span', type: 'date-range', label: 'Periodo' },
    { id: 'tint', type: 'color', label: 'Color' },
  ],
}

describe('<InputDialog> tipos nuevos', () => {
  test('envía textarea, slider, multi-select, hora, rango y color tipados', async () => {
    let got: Record<string, InputValue> | null | undefined
    mount(full, (v) => (got = v))
    expect(field('bio').tagName).toBe('TEXTAREA')
    expect(field('bio').getAttribute('rows')).toBe('5')
    await change(field('bio'), 'Hola\nmundo')
    expect(slider().getAttribute('aria-valuenow')).toBe('4')
    slider().focus()
    await key('ArrowRight')
    await key('ArrowRight')
    await click(field('tags'))
    await toggle('Camión')
    await toggle('Árbol')
    await change(field('at'), '0930')
    expect(field('at').value).toBe('09:30')
    await change(field('span'), '01022026')
    await change(field('span-to'), '03042026')
    expect(field('span').value).toBe('01/02/2026')
    await change(field('tint'), '1A2b3C')
    expect(field('tint').value).toBe('#1A2b3C')
    await click(byText('Aceptar'))
    expect(got).toEqual({
      bio: 'Hola\nmundo',
      vol: 6,
      tags: ['a', 'c'],
      at: '09:30',
      span: ['2026-02-01', '2026-04-03'],
      tint: '#1a2b3c',
    })
  })

  test('vacíos opcionales: multi-select -> [], rango/hora/color -> null, slider -> su valor', async () => {
    let got: Record<string, InputValue> | null | undefined
    mount(full, (v) => (got = v))
    await click(byText('Aceptar'))
    expect(got).toEqual({
      bio: '',
      vol: 4,
      tags: [],
      at: null,
      span: null,
      tint: null,
    })
  })

  test('los defaults de multi-select, rango y color llegan al control', () => {
    mount({
      id: 'f',
      title: 'T',
      fields: [
        { ...tags, default: ['b'] },
        {
          id: 'span',
          type: 'date-range',
          label: 'Periodo',
          default: ['2026-01-02', '2026-03-04'],
        },
        { id: 'tint', type: 'color', label: 'Color', default: '#ff0000' },
      ],
    })
    expect(field('tags').textContent).toBe('Barco')
    expect(field('span').value).toBe('02/01/2026')
    expect(field('span-to').value).toBe('04/03/2026')
    expect(field('tint').value).toBe('#ff0000')
    expect(
      host.querySelector<HTMLInputElement>('input[type="color"]')!.value,
    ).toBe('#ff0000')
  })

  test('el selector de color nativo escribe en el campo hexadecimal', async () => {
    mount(full)
    await change(
      host.querySelector<HTMLInputElement>('input[type="color"]')!,
      '#00ff00',
    )
    expect(field('tint').value).toBe('#00ff00')
  })

  test('slider: flechas, páginas, Inicio y Fin; valor tabular y aria', async () => {
    mount(full)
    const s = slider()
    expect(s.getAttribute('aria-valuemin')).toBe('0')
    expect(s.getAttribute('aria-valuemax')).toBe('10')
    expect(s.getAttribute('aria-labelledby')).not.toBeNull()
    expect(host.querySelector('output')!.className).toContain('tabular-nums')
    s.focus()
    await key('End')
    expect(s.getAttribute('aria-valuenow')).toBe('10')
    expect(host.querySelector('output')!.textContent).toBe('10')
    await key('ArrowRight')
    expect(s.getAttribute('aria-valuenow')).toBe('10')
    await key('Home')
    expect(s.getAttribute('aria-valuenow')).toBe('0')
    await key('PageUp')
    expect(s.getAttribute('aria-valuenow')).toBe('10')
    await key('PageDown')
    expect(s.getAttribute('aria-valuenow')).toBe('0')
    await key('ArrowDown')
    expect(s.getAttribute('aria-valuenow')).toBe('0')
  })

  test('slider: el pulgar sigue el valor', async () => {
    mount(full)
    const thumb = () => host.querySelector<HTMLElement>('[data-thumb]')!
    expect(thumb().style.left).toBe('40%')
    slider().focus()
    await key('End')
    expect(thumb().style.left).toBe('100%')
  })

  test('slider disabled no responde al teclado y sale con su valor', async () => {
    let got: Record<string, InputValue> | null | undefined
    mount(
      {
        id: 'f',
        title: 'T',
        fields: [
          { id: 'v', type: 'slider', label: 'V', default: 30, disabled: true },
        ],
      },
      (v) => (got = v),
    )
    expect(slider().getAttribute('aria-disabled')).toBe('true')
    slider().focus()
    await key('ArrowRight')
    expect(slider().getAttribute('aria-valuenow')).toBe('30')
    await click(byText('Aceptar'))
    expect(got).toEqual({ v: 30 })
  })

  test('multi-select: la lista queda abierta, respeta maxSelected y se puede quitar', async () => {
    let got: Record<string, InputValue> | null | undefined
    mount(
      { id: 'f', title: 'T', fields: [{ ...tags, maxSelected: 2 }] },
      (v) => (got = v),
    )
    await click(field('tags'))
    expect(opts()[0]!.parentElement!.getAttribute('aria-multiselectable')).toBe(
      'true',
    )
    await toggle('Árbol')
    await toggle('Barco')
    expect(field('tags').getAttribute('aria-expanded')).toBe('true')
    expect(field('tags').textContent).toBe('Árbol, Barco')
    await toggle('Camión')
    expect(field('tags').textContent).toBe('Árbol, Barco')
    expect(opts()[2]!.getAttribute('aria-disabled')).toBe('true')
    await toggle('Árbol')
    expect(field('tags').textContent).toBe('Barco')
    await click(byText('Aceptar'))
    expect(got).toEqual({ tags: ['b'] })
  })

  test('multi-select: el teclado alterna con Espacio y Enter', async () => {
    mount({ id: 'f', title: 'T', fields: [tags] })
    field('tags').focus()
    await key('ArrowDown') // abre
    await key(' ') // Árbol
    await key('ArrowDown')
    await key('Enter') // Barco
    expect(field('tags').textContent).toBe('Árbol, Barco')
    expect(field('tags').getAttribute('aria-expanded')).toBe('true')
  })

  test('select searchable: la caja de búsqueda toma el foco y filtra sin tildes', async () => {
    const out: unknown[] = []
    mount(
      {
        id: 'f',
        title: 'T',
        fields: [{ ...tags, type: 'select', searchable: true }],
      },
      (v) => out.push(v),
    )
    await click(field('tags'))
    expect(document.activeElement).toBe(search())
    expect(opts()).toHaveLength(3)
    await change(search(), 'CAMION')
    expect(opts().map((o) => o.textContent)).toEqual(['Camión'])
    await change(search(), 'zzz')
    expect(opts()).toHaveLength(0)
    expect(host.textContent).toContain('Sin resultados.')
    await change(search(), 'bar')
    await key('Enter')
    expect(field('tags').textContent).toBe('Barco')
    expect(out).toEqual([])
  })

  test('clearable: el botón vacía el campo y solo aparece si hay valor', async () => {
    let got: Record<string, InputValue> | null | undefined
    mount(
      {
        id: 'f',
        title: 'T',
        fields: [
          {
            id: 't',
            type: 'text',
            label: 'T',
            clearable: true,
            default: 'hola',
          },
          {
            id: 's',
            type: 'select',
            label: 'S',
            clearable: true,
            default: 'a',
            options: [{ value: 'a', label: 'A' }],
          },
        ],
      },
      (v) => (got = v),
    )
    await click(host.querySelector('[aria-label="Vaciar T"]')!)
    await click(host.querySelector('[aria-label="Vaciar S"]')!)
    expect(field('t').value).toBe('')
    expect(host.querySelector('[aria-label="Vaciar T"]')).toBeNull()
    expect(host.querySelector('[aria-label="Vaciar S"]')).toBeNull()
    await click(byText('Aceptar'))
    expect(got).toEqual({ t: '', s: null })
  })

  test('password, maxLength, minLength e ícono', async () => {
    mount(
      {
        id: 'f',
        title: 'T',
        fields: [
          {
            id: 'pin',
            type: 'text',
            label: 'PIN',
            password: true,
            minLength: 4,
            maxLength: 6,
            icon: 'lock',
          },
        ],
      },
      () => {},
      { lock: <svg data-testid="lock" /> },
    )
    expect(field('pin').type).toBe('password')
    expect(field('pin').getAttribute('maxlength')).toBe('6')
    expect(host.querySelector('[data-testid="lock"]')).not.toBeNull()
    await change(field('pin'), '12')
    await click(byText('Aceptar'))
    expect(host.textContent).toContain('Escribe al menos 4 caracteres.')
  })

  test('textarea: contador con maxLength y error de minLength', async () => {
    mount({
      id: 'f',
      title: 'T',
      fields: [
        {
          id: 'bio',
          type: 'textarea',
          label: 'Bio',
          minLength: 5,
          maxLength: 20,
        },
      ],
    })
    await change(field('bio'), 'abc')
    expect(host.textContent).toContain('3/20')
    await click(byText('Aceptar'))
    expect(host.textContent).toContain('Escribe al menos 5 caracteres.')
  })

  test('disabled: el campo no se edita, no se valida y sale con su default', async () => {
    let got: Record<string, InputValue> | null | undefined
    mount(
      {
        id: 'f',
        title: 'T',
        fields: [
          {
            id: 'fixed',
            type: 'text',
            label: 'Fijo',
            required: true,
            disabled: true,
            default: 'fijo',
          },
          { id: 'open', type: 'text', label: 'Libre' },
        ],
      },
      (v) => (got = v),
    )
    expect(field('fixed').disabled).toBe(true)
    // el foco inicial salta el campo deshabilitado
    expect(document.activeElement).toBe(field('open'))
    await click(byText('Aceptar'))
    expect(got).toEqual({ fixed: 'fijo', open: '' })
  })

  test('rango de fechas: el faltante y el orden son errores', async () => {
    let got: Record<string, InputValue> | null | undefined
    mount(
      {
        id: 'f',
        title: 'T',
        fields: [{ id: 'span', type: 'date-range', label: 'Periodo' }],
      },
      (v) => (got = v),
    )
    await change(field('span'), '10032026')
    await click(byText('Aceptar'))
    expect(host.textContent).toContain('Completa las dos fechas.')
    await change(field('span-to'), '09032026')
    await click(byText('Aceptar'))
    expect(host.textContent).toContain(
      'La fecha final no puede ser anterior a la inicial.',
    )
    expect(got).toBeUndefined()
    await change(field('span-to'), '11032026')
    await click(byText('Aceptar'))
    expect(got).toEqual({ span: ['2026-03-10', '2026-03-11'] })
  })

  test('multi-select requerido sin elegir enfoca el disparador', async () => {
    mount({
      id: 'f',
      title: 'T',
      fields: [
        { id: 't', type: 'text', label: 'T' },
        { ...tags, required: true },
      ],
    })
    await click(byText('Aceptar'))
    expect(host.textContent).toContain('Elige al menos una opción.')
    expect(document.activeElement).toBe(field('tags'))
  })

  test('allowCancel: false oculta Cancelar y Escape no cierra', async () => {
    const out: unknown[] = []
    mount(
      {
        id: 'f',
        title: 'T',
        allowCancel: false,
        fields: [{ id: 'name', type: 'text', label: 'Nombre' }],
      },
      (v) => out.push(v),
    )
    expect(buttons().map((b) => b.textContent)).toEqual(['Aceptar'])
    await key('Escape')
    expect(out).toEqual([])
    await click(byText('Aceptar'))
    expect(out).toEqual([{ name: '' }])
  })

  test('el foco inicial llega a un textarea y Tab hacia atrás da la vuelta', async () => {
    mount({
      id: 'f',
      title: 'T',
      fields: [{ id: 'bio', type: 'textarea', label: 'Bio' }],
    })
    expect(document.activeElement).toBe(field('bio'))
    await key('Tab', true)
    expect(document.activeElement).toBe(byText('Aceptar'))
  })
})
