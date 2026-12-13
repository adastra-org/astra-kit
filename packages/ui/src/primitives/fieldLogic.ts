import type { InputField, InputOption, InputValue } from '@adastrarp/nui'

// Lógica de los campos de InputDialog, sin React.

/**
 * Valor crudo de un campo mientras se edita. Texto en casi todos (number, slider, date, time y color también: se
 * parsean al enviar); `boolean` en checkbox; `string[]` en multi-select (valores elegidos) y date-range (`[desde, hasta]`
 * en `dd/mm/aaaa`).
 */
export type Raw = string | boolean | string[]

export const fieldLabel = (f: InputField) =>
  f.required ? f.label : `${f.label} (opcional)`

export const invalid = (id: string, error?: string) => ({
  'aria-invalid': error ? (true as const) : undefined,
  'aria-describedby': error ? `${id}-error` : undefined,
})

/** `YYYY-MM-DD` -> `dd/mm/aaaa`. Cualquier otra cosa queda igual. */
export const isoToDisplay = (iso: string): string => {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso)
  return m ? `${m[3]}/${m[2]}/${m[1]}` : iso
}

/** `dd/mm/aaaa` válido -> `YYYY-MM-DD`; si no es una fecha real, `null`. */
export const displayToIso = (text: string): string | null => {
  const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(text.trim())
  if (!m) return null
  const [d, mo, y] = [Number(m[1]), Number(m[2]), Number(m[3])]
  const date = new Date(Date.UTC(y, mo - 1, d))
  if (
    date.getUTCFullYear() !== y ||
    date.getUTCMonth() !== mo - 1 ||
    date.getUTCDate() !== d
  )
    return null
  return `${m[3]}-${m[2]}-${m[1]}`
}

/** Escribe las barras solas: `01051990` -> `01/05/1990`. */
export const maskDate = (text: string): string => {
  const digits = text.replace(/\D/g, '').slice(0, 8)
  if (digits.length <= 2) return digits
  if (digits.length <= 4) return `${digits.slice(0, 2)}/${digits.slice(2)}`
  return `${digits.slice(0, 2)}/${digits.slice(2, 4)}/${digits.slice(4)}`
}

const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/
const HEX_RE = /^#[0-9a-fA-F]{6}$/

/** Escribe los dos puntos solos: `0930` -> `09:30`. */
export const maskTime = (text: string): string => {
  const digits = text.replace(/\D/g, '').slice(0, 4)
  return digits.length <= 2
    ? digits
    : `${digits.slice(0, 2)}:${digits.slice(2)}`
}

/** Antepone `#` y deja solo hasta 6 dígitos hexadecimales. Vacío queda vacío. */
export const maskHex = (text: string): string => {
  const hex = text.replace(/[^0-9a-fA-F]/g, '').slice(0, 6)
  return hex === '' ? '' : `#${hex}`
}

export const isHex = (text: string): boolean => HEX_RE.test(text)

const list = (raw: Raw): string[] => (Array.isArray(raw) ? raw : [])

/** Valor inicial (crudo) de un campo a partir de su `default`. */
export function initial(f: InputField): Raw {
  const d = f.default
  switch (f.type) {
    case 'checkbox':
      return d === true
    case 'multi-select':
      return Array.isArray(d) ? d.map(String) : []
    case 'date-range': {
      const [from, to] = Array.isArray(d) ? d : []
      return [isoToDisplay(String(from ?? '')), isoToDisplay(String(to ?? ''))]
    }
    case 'date':
      return d === undefined ? '' : isoToDisplay(String(d))
    case 'slider': {
      const { min } = sliderBounds(f)
      const n = Number(d)
      return String(d === undefined || !Number.isFinite(n) ? min : n)
    }
    default:
      return d === undefined || Array.isArray(d) ? '' : String(d)
  }
}

/** ¿El campo no tiene valor? (para mostrar "Vaciar"). */
export function isEmptyRaw(f: InputField, raw: Raw): boolean {
  if (f.type === 'checkbox' || f.type === 'slider') return false
  if (Array.isArray(raw)) return raw.every((v) => v.trim() === '')
  return String(raw).trim() === ''
}

/** Valor crudo "vacío" de un campo, para el botón de vaciar. */
export function emptyRaw(f: InputField): Raw {
  if (f.type === 'multi-select') return []
  if (f.type === 'date-range') return ['', '']
  return ''
}

/** Error de validación en español o `undefined`. Los vacíos opcionales son válidos y los campos `disabled` no se validan. */
export function validate(f: InputField, raw: Raw): string | undefined {
  if (f.disabled) return undefined
  if (f.type === 'checkbox') {
    return f.required && raw !== true ? 'Debes marcar esta casilla.' : undefined
  }
  if (f.type === 'multi-select') {
    const picked = list(raw)
    if (picked.length === 0)
      return f.required ? 'Elige al menos una opción.' : undefined
    if (f.maxSelected !== undefined && picked.length > f.maxSelected)
      return `Elige como máximo ${f.maxSelected}.`
    return undefined
  }
  if (f.type === 'date-range') {
    const [from = '', to = ''] = list(raw).map((v) => v.trim())
    if (from === '' && to === '')
      return f.required ? 'Este campo es obligatorio.' : undefined
    if (from === '' || to === '') return 'Completa las dos fechas.'
    const a = displayToIso(from)
    const b = displayToIso(to)
    if (a === null || b === null)
      return 'Escribe fechas reales en formato dd/mm/aaaa.'
    if (b < a) return 'La fecha final no puede ser anterior a la inicial.'
    return undefined
  }
  const text = String(raw).trim()
  if (text === '') return f.required ? 'Este campo es obligatorio.' : undefined
  if (f.type === 'number' || f.type === 'slider') {
    const n = Number(text)
    if (!Number.isFinite(n)) return 'Escribe un número.'
    if (f.min !== undefined && n < f.min) return `El mínimo es ${f.min}.`
    if (f.max !== undefined && n > f.max) return `El máximo es ${f.max}.`
  }
  if (f.type === 'date' && displayToIso(text) === null)
    return 'Escribe una fecha real en formato dd/mm/aaaa.'
  if (f.type === 'time' && !TIME_RE.test(text))
    return 'Escribe una hora en formato HH:mm.'
  if (f.type === 'color' && !HEX_RE.test(text))
    return 'Escribe un color como #1a2b3c.'
  if (f.type === 'text' || f.type === 'textarea') {
    const len = String(raw).length
    if (f.minLength !== undefined && len < f.minLength)
      return `Escribe al menos ${f.minLength} caracteres.`
    if (f.maxLength !== undefined && len > f.maxLength)
      return `Escribe como máximo ${f.maxLength} caracteres.`
  }
  return undefined
}

/**
 * Valor final para Lua. number y slider -> `number`; checkbox -> `boolean`; date -> `YYYY-MM-DD`; time -> `HH:mm`; color ->
 * `#rrggbb` en minúscula; multi-select -> `string[]` en el orden de `options` (vacío: `[]`); date-range -> `[desde, hasta]`
 * en `YYYY-MM-DD`; vacío en number/select/date/time/color/date-range -> `null`.
 */
export function toValue(f: InputField, raw: Raw): InputValue {
  if (f.type === 'checkbox') return raw === true
  if (f.type === 'multi-select') {
    const picked = new Set(list(raw))
    return (f.options ?? []).map((o) => o.value).filter((v) => picked.has(v))
  }
  if (f.type === 'date-range') {
    const [from = '', to = ''] = list(raw).map((v) => v.trim())
    if (from === '' && to === '') return null
    const a = displayToIso(from)
    const b = displayToIso(to)
    return a && b ? [a, b] : null
  }
  const text = String(raw).trim()
  if (f.type === 'number') return text === '' ? null : Number(text)
  if (f.type === 'slider')
    return text === '' ? sliderBounds(f).min : Number(text)
  if (f.type === 'text' || f.type === 'textarea') return String(raw)
  if (f.type === 'date') return text === '' ? null : displayToIso(text)
  if (f.type === 'color') return text === '' ? null : text.toLowerCase()
  return text === '' ? null : text
}

/** Filtra opciones por etiqueta: sin distinguir mayúsculas ni tildes. Consulta vacía = todas. */
export function filterOptions(
  options: InputOption[],
  query: string,
): InputOption[] {
  const fold = (s: string) =>
    s
      .normalize('NFD')
      .replace(/\p{Diacritic}/gu, '')
      .toLowerCase()
  const q = fold(query.trim())
  return q === '' ? options : options.filter((o) => fold(o.label).includes(q))
}

/** Agrega o quita `value`; al llegar a `max` ignora las altas nuevas. */
export function toggleOption(
  picked: string[],
  value: string,
  max?: number,
): string[] {
  if (picked.includes(value)) return picked.filter((v) => v !== value)
  if (max !== undefined && picked.length >= max) return picked
  return [...picked, value]
}

export interface SliderBounds {
  min: number
  max: number
  step: number
}

/** `min` 0, `max` 100, `step` 1 por defecto; un `max` menor que `min` o un paso no positivo se corrigen. */
export function sliderBounds(f: InputField): SliderBounds {
  const min = f.min ?? 0
  const max = Math.max(min, f.max ?? 100)
  const step = f.step !== undefined && f.step > 0 ? f.step : 1
  return { min, max, step }
}

/** Valor dentro de `[min, max]` y alineado a `step` desde `min` (sin arrastrar decimales de coma flotante). */
export function snapSlider(
  v: number,
  { min, max, step }: SliderBounds,
): number {
  const clamped = Math.min(max, Math.max(min, v))
  const snapped = min + Math.round((clamped - min) / step) * step
  const decimals = (String(step).split('.')[1] ?? '').length
  return Math.min(max, Number(snapped.toFixed(Math.max(decimals, 0) + 2)))
}

/** Valor nuevo para una tecla del slider, o `null` si la tecla no es suya. Av Pág / Re Pág mueven 10 pasos. */
export function sliderKey(
  key: string,
  value: number,
  b: SliderBounds,
): number | null {
  switch (key) {
    case 'ArrowRight':
    case 'ArrowUp':
      return snapSlider(value + b.step, b)
    case 'ArrowLeft':
    case 'ArrowDown':
      return snapSlider(value - b.step, b)
    case 'PageUp':
      return snapSlider(value + b.step * 10, b)
    case 'PageDown':
      return snapSlider(value - b.step * 10, b)
    case 'Home':
      return b.min
    case 'End':
      return snapSlider(b.max, b)
    default:
      return null
  }
}
