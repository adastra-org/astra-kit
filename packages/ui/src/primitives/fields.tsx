import type { InputField } from '@adastrarp/nui'
import { Check, ChevronDown, Minus, Plus, X } from 'lucide-react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import {
  useEffect,
  useId,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
} from 'react'
import { cx } from '../cx'
import {
  fieldLabel,
  filterOptions,
  invalid,
  isHex,
  maskDate,
  maskHex,
  maskTime,
  sliderBounds,
  sliderKey,
  snapSlider,
  toggleOption,
  type Raw,
} from './fieldLogic'
import type { IconMap } from './shared'

export type { Raw } from './fieldLogic'

export interface ControlProps {
  field: InputField
  value: Raw
  error?: string
  onChange: (v: Raw) => void
  /** Íconos por clave para `field.icon`. */
  icons?: IconMap
}

// Springs del DS Faku: `snappy` para estados de control, `gentle` para lo que entra.
const SNAPPY = { type: 'spring', stiffness: 320, damping: 24, mass: 1 } as const
const GENTLE = { type: 'spring', stiffness: 120, damping: 14, mass: 1 } as const

// El padding horizontal lo pone `pad`: depende de si hay ícono a la izquierda y botón de vaciar a la derecha.
const BOX =
  'h-10 w-full rounded-full border bg-surface-sunken text-body text-ink transition-colors duration-(--duration-fast) placeholder:text-ink-subtle focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus disabled:cursor-not-allowed disabled:opacity-50 motion-reduce:transition-none'

const pad = (icon: boolean, clear: boolean) =>
  cx(icon ? 'pl-10' : 'pl-4', clear ? 'pr-10' : 'pr-4')

const iconOf = (f: InputField, icons?: IconMap): ReactNode =>
  f.icon ? icons?.[f.icon] : undefined

/** Descripción (si no hay error) o el error del campo, enlazado por `${id}-error`. */
export function FieldNote({
  id,
  description,
  error,
}: {
  id: string
  description?: string
  error?: string
}) {
  if (error) {
    return (
      <p id={`${id}-error`} className="text-caption text-danger">
        Error: {error}
      </p>
    )
  }
  return description ? (
    <p className="text-caption text-ink-muted">{description}</p>
  ) : null
}

const border = (error?: string) =>
  error ? 'border-danger' : 'border-border-strong'

/** Ícono a la izquierda de un control (decorativo). `top` lo alinea arriba, para el textarea. */
function Lead({ icon, top }: { icon: ReactNode; top?: boolean }) {
  if (!icon) return null
  return (
    <span
      aria-hidden
      className={cx(
        'pointer-events-none absolute left-3.5 grid size-5 place-items-center text-ink-muted [&_svg]:size-4',
        top ? 'top-3' : 'top-1/2 -translate-y-1/2',
      )}
    >
      {icon}
    </span>
  )
}

/** Botón "Vaciar" a la derecha de un control; solo si hay algo que vaciar. */
function Clear({
  show,
  label,
  onClick,
  className = 'right-2',
}: {
  show: boolean
  label: string
  onClick: () => void
  className?: string
}) {
  if (!show) return null
  return (
    <button
      type="button"
      aria-label={`Vaciar ${label}`}
      onClick={onClick}
      className={cx(
        'absolute top-1/2 grid size-6 -translate-y-1/2 place-items-center rounded-full text-ink-muted transition-colors duration-(--duration-fast) hover:bg-surface-overlay hover:text-ink focus-visible:outline-2 focus-visible:outline-focus motion-reduce:transition-none',
        className,
      )}
    >
      <X size={14} aria-hidden />
    </button>
  )
}

/* ---------- text / textarea ---------- */

/**
 * Texto de una línea: `password` oculta lo que se escribe, `icon` va a la izquierda, `clearable` suma "Vaciar" y
 * `maxLength` corta la escritura (el error de `minLength` sale al enviar).
 */
export function TextField({
  field: f,
  value,
  error,
  onChange,
  icons,
}: ControlProps) {
  const id = useId()
  const icon = iconOf(f, icons)
  const text = String(value)
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-label text-ink">
        {fieldLabel(f)}
      </label>
      <div className="relative">
        <Lead icon={icon} />
        <input
          id={id}
          name={f.id}
          type={f.password ? 'password' : 'text'}
          autoComplete="off"
          value={text}
          placeholder={f.placeholder}
          disabled={f.disabled}
          maxLength={f.maxLength}
          {...invalid(id, error)}
          onChange={(e) => onChange(e.target.value)}
          className={cx(
            BOX,
            pad(Boolean(icon), Boolean(f.clearable)),
            border(error),
          )}
        />
        <Clear
          show={Boolean(f.clearable) && !f.disabled && text !== ''}
          label={f.label}
          onClick={() => onChange('')}
        />
      </div>
      <FieldNote id={id} description={f.description} error={error} />
    </div>
  )
}

/** Texto de varias líneas (`rows`, default 3) con contador cuando hay `maxLength`. */
export function TextareaField({
  field: f,
  value,
  error,
  onChange,
  icons,
}: ControlProps) {
  const id = useId()
  const icon = iconOf(f, icons)
  const text = String(value)
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-label text-ink">
        {fieldLabel(f)}
      </label>
      <div className="relative">
        <Lead icon={icon} top />
        <textarea
          id={id}
          name={f.id}
          rows={f.rows ?? 3}
          value={text}
          placeholder={f.placeholder}
          disabled={f.disabled}
          maxLength={f.maxLength}
          {...invalid(id, error)}
          onChange={(e) => onChange(e.target.value)}
          className={cx(
            'w-full resize-none rounded-3xl border bg-surface-sunken py-2.5 text-body text-ink transition-colors duration-(--duration-fast) placeholder:text-ink-subtle focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus disabled:cursor-not-allowed disabled:opacity-50 motion-reduce:transition-none',
            icon ? 'pl-10' : 'pl-4',
            f.clearable ? 'pr-10' : 'pr-4',
            border(error),
          )}
        />
        {f.clearable && !f.disabled && text !== '' && (
          <button
            type="button"
            aria-label={`Vaciar ${f.label}`}
            onClick={() => onChange('')}
            className="absolute top-2 right-2 grid size-6 place-items-center rounded-full text-ink-muted transition-colors duration-(--duration-fast) hover:bg-surface-overlay hover:text-ink focus-visible:outline-2 focus-visible:outline-focus motion-reduce:transition-none"
          >
            <X size={14} aria-hidden />
          </button>
        )}
      </div>
      {f.maxLength !== undefined && (
        <p
          aria-hidden
          className="text-right text-caption text-ink-subtle tabular-nums"
        >
          {text.length}/{f.maxLength}
        </p>
      )}
      <FieldNote id={id} description={f.description} error={error} />
    </div>
  )
}

/* ---------- number ---------- */

/**
 * Número con stepper propio: [-] valor [+]. Sin las flechitas nativas (cada navegador las dibuja distinto). ↑ / ↓ suman y
 * restan `step`; los botones se deshabilitan en `min` / `max`.
 */
export function NumberField({
  field: f,
  value,
  error,
  onChange,
  icons,
}: ControlProps) {
  const id = useId()
  const icon = iconOf(f, icons)
  const step = f.step ?? 1
  const n = Number(String(value).trim())
  const has = String(value).trim() !== '' && Number.isFinite(n)
  const clamp = (v: number) =>
    Math.min(f.max ?? Infinity, Math.max(f.min ?? -Infinity, v))
  const bump = (dir: 1 | -1) => {
    const base = has ? n : (f.min ?? 0) - (dir === 1 ? step : -step)
    // Redondeo al múltiplo de step para no arrastrar decimales de coma flotante.
    const next = clamp(Math.round((base + dir * step) / step) * step)
    onChange(String(next))
  }
  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return
    e.preventDefault()
    bump(e.key === 'ArrowUp' ? 1 : -1)
  }
  const stepButton =
    'grid size-8 shrink-0 place-items-center rounded-full text-ink transition-colors duration-(--duration-fast) hover:bg-surface-overlay focus-visible:outline-2 focus-visible:outline-focus disabled:cursor-not-allowed disabled:text-ink-subtle disabled:hover:bg-transparent motion-reduce:transition-none'
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-label text-ink">
        {fieldLabel(f)}
      </label>
      <div
        className={cx(
          'flex h-10 items-center gap-1 rounded-full border bg-surface-sunken px-1',
          f.disabled && 'opacity-50',
          border(error),
        )}
      >
        {icon && (
          <span
            aria-hidden
            className="grid size-8 shrink-0 place-items-center text-ink-muted [&_svg]:size-4"
          >
            {icon}
          </span>
        )}
        <motion.button
          type="button"
          aria-label="Restar"
          tabIndex={-1}
          disabled={f.disabled || (has && f.min !== undefined && n <= f.min)}
          onClick={() => bump(-1)}
          whileTap={{ scale: 0.85 }}
          transition={SNAPPY}
          className={stepButton}
        >
          <Minus size={16} aria-hidden />
        </motion.button>
        <input
          id={id}
          name={f.id}
          type="text"
          inputMode="decimal"
          autoComplete="off"
          value={String(value)}
          placeholder={f.placeholder}
          disabled={f.disabled}
          {...invalid(id, error)}
          onKeyDown={onKeyDown}
          onChange={(e) => onChange(e.target.value)}
          className="h-full min-w-0 flex-1 bg-transparent text-center text-body text-ink tabular-nums placeholder:text-ink-subtle focus-visible:outline-none disabled:cursor-not-allowed"
        />
        <motion.button
          type="button"
          aria-label="Sumar"
          tabIndex={-1}
          disabled={f.disabled || (has && f.max !== undefined && n >= f.max)}
          onClick={() => bump(1)}
          whileTap={{ scale: 0.85 }}
          transition={SNAPPY}
          className={stepButton}
        >
          <Plus size={16} aria-hidden />
        </motion.button>
      </div>
      <FieldNote id={id} description={f.description} error={error} />
    </div>
  )
}

/* ---------- slider ---------- */

/**
 * Slider propio: pista y pulgar sobre roles (sin `input[type=range]`, que cada navegador dibuja distinto). `role="slider"`
 * con ← ↓ restan, → ↑ suman un `step`, Av Pág / Re Pág diez, Inicio / Fin van a `min` / `max`. El valor se lee a la derecha
 * del nombre con números tabulares. Arrastrar con el mouse mueve el pulgar sin transición; el teclado, 120 ms.
 */
export function SliderField({
  field: f,
  value,
  error,
  onChange,
}: ControlProps) {
  const id = useId()
  const labelId = `${id}-label`
  const bounds = sliderBounds(f)
  const { min, max } = bounds
  const parsed = Number(String(value))
  const n = snapSlider(Number.isFinite(parsed) ? parsed : min, bounds)
  const pct = max === min ? 0 : ((n - min) / (max - min)) * 100
  const track = useRef<HTMLDivElement>(null)
  const [drag, setDrag] = useState(false)

  const set = (v: number) => onChange(String(v))
  const fromPointer = (clientX: number) => {
    const rect = track.current?.getBoundingClientRect()
    if (!rect || rect.width <= 0) return
    const ratio = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width))
    set(snapSlider(min + ratio * (max - min), bounds))
  }
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (f.disabled) return
    const next = sliderKey(e.key, n, bounds)
    if (next === null) return
    e.preventDefault()
    set(next)
  }
  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (f.disabled) return
    e.currentTarget.setPointerCapture?.(e.pointerId)
    setDrag(true)
    fromPointer(e.clientX)
  }

  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-baseline justify-between gap-3">
        <span id={labelId} className="text-label text-ink">
          {fieldLabel(f)}
        </span>
        <output
          htmlFor={id}
          aria-hidden
          className="text-data text-ink tabular-nums"
        >
          {n}
        </output>
      </div>
      <div
        id={id}
        data-field={f.id}
        role="slider"
        tabIndex={f.disabled ? -1 : 0}
        aria-labelledby={labelId}
        aria-valuemin={min}
        aria-valuemax={max}
        aria-valuenow={n}
        aria-disabled={f.disabled || undefined}
        {...invalid(id, error)}
        onKeyDown={onKeyDown}
        onPointerDown={onPointerDown}
        onPointerMove={(e) => drag && fromPointer(e.clientX)}
        onPointerUp={() => setDrag(false)}
        onPointerCancel={() => setDrag(false)}
        className={cx(
          'relative flex h-8 touch-none items-center rounded-full px-2.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus',
          f.disabled ? 'cursor-not-allowed opacity-50' : 'cursor-pointer',
        )}
      >
        <div
          ref={track}
          className="relative h-2.5 w-full rounded-full border border-border-strong bg-surface-sunken"
        >
          <div
            aria-hidden
            className="absolute inset-y-0 left-0 rounded-full bg-accent-fill"
            style={{ width: `${pct}%` }}
          />
          <span
            aria-hidden
            data-thumb
            style={{ left: `${pct}%` }}
            className={cx(
              'absolute top-1/2 size-5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-accent-fill bg-surface-raised shadow-card',
              !drag &&
                'transition-[left] duration-(--duration-fast) motion-reduce:transition-none',
            )}
          />
        </div>
      </div>
      <FieldNote id={id} description={f.description} error={error} />
    </div>
  )
}

/* ---------- date / time ---------- */

/** Fecha en `dd/mm/aaaa` (formato local). A Lua sigue yendo `YYYY-MM-DD`. */
export function DateField({
  field: f,
  value,
  error,
  onChange,
  icons,
}: ControlProps) {
  const id = useId()
  const icon = iconOf(f, icons)
  const text = String(value)
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-label text-ink">
        {fieldLabel(f)}
      </label>
      <div className="relative">
        <Lead icon={icon} />
        <input
          id={id}
          name={f.id}
          type="text"
          inputMode="numeric"
          autoComplete="off"
          placeholder={f.placeholder ?? 'dd/mm/aaaa'}
          value={text}
          disabled={f.disabled}
          {...invalid(id, error)}
          onChange={(e) => onChange(maskDate(e.target.value))}
          className={cx(
            BOX,
            pad(Boolean(icon), Boolean(f.clearable)),
            'tabular-nums',
            border(error),
          )}
        />
        <Clear
          show={Boolean(f.clearable) && !f.disabled && text !== ''}
          label={f.label}
          onClick={() => onChange('')}
        />
      </div>
      <FieldNote id={id} description={f.description} error={error} />
    </div>
  )
}

/** Hora en `HH:mm` de 24 h: los dos puntos se escriben solos. */
export function TimeField({
  field: f,
  value,
  error,
  onChange,
  icons,
}: ControlProps) {
  const id = useId()
  const icon = iconOf(f, icons)
  const text = String(value)
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-label text-ink">
        {fieldLabel(f)}
      </label>
      <div className="relative">
        <Lead icon={icon} />
        <input
          id={id}
          name={f.id}
          type="text"
          inputMode="numeric"
          autoComplete="off"
          placeholder={f.placeholder ?? 'hh:mm'}
          value={text}
          disabled={f.disabled}
          {...invalid(id, error)}
          onChange={(e) => onChange(maskTime(e.target.value))}
          className={cx(
            BOX,
            pad(Boolean(icon), Boolean(f.clearable)),
            'tabular-nums',
            border(error),
          )}
        />
        <Clear
          show={Boolean(f.clearable) && !f.disabled && text !== ''}
          label={f.label}
          onClick={() => onChange('')}
        />
      </div>
      <FieldNote id={id} description={f.description} error={error} />
    </div>
  )
}

/** Rango de fechas: dos campos `dd/mm/aaaa` (desde / hasta). Lua recibe `[desde, hasta]` en `YYYY-MM-DD`. */
export function DateRangeField({
  field: f,
  value,
  error,
  onChange,
}: ControlProps) {
  const id = useId()
  const labelId = `${id}-label`
  const [from = '', to = ''] = Array.isArray(value) ? value : []
  const set = (i: 0 | 1, v: string) =>
    onChange(i === 0 ? [maskDate(v), to] : [from, maskDate(v)])
  const input = (i: 0 | 1, text: string, label: string) => (
    <input
      name={i === 0 ? f.id : `${f.id}-to`}
      aria-label={label}
      type="text"
      inputMode="numeric"
      autoComplete="off"
      placeholder="dd/mm/aaaa"
      value={text}
      disabled={f.disabled}
      {...invalid(id, error)}
      onChange={(e) => set(i, e.target.value)}
      className={cx(BOX, 'min-w-0 px-4 tabular-nums', border(error))}
    />
  )
  return (
    <div
      role="group"
      aria-labelledby={labelId}
      className="flex flex-col gap-1.5"
    >
      <span id={labelId} className="text-label text-ink">
        {fieldLabel(f)}
      </span>
      <div className="flex items-center gap-2">
        {input(0, from, `${f.label}: desde`)}
        <span aria-hidden className="text-ink-muted">
          –
        </span>
        {input(1, to, `${f.label}: hasta`)}
      </div>
      {f.clearable && !f.disabled && (from !== '' || to !== '') && (
        <button
          type="button"
          onClick={() => onChange(['', ''])}
          className="w-fit rounded-full px-2 text-caption text-ink-muted hover:text-ink focus-visible:outline-2 focus-visible:outline-focus"
        >
          Vaciar {f.label}
        </button>
      )}
      <FieldNote id={id} description={f.description} error={error} />
    </div>
  )
}

/* ---------- color ---------- */

/**
 * Color `#rrggbb`: el campo de texto es el control accesible (se escribe el hexadecimal) y a la izquierda hay una muestra
 * que es un `input[type=color]` nativo, por si el navegador ofrece su selector. Vacío es válido (sin color).
 */
export function ColorField({ field: f, value, error, onChange }: ControlProps) {
  const id = useId()
  const text = String(value)
  const ok = isHex(text)
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-label text-ink">
        {fieldLabel(f)}
      </label>
      <div className="relative">
        <input
          type="color"
          aria-label={`Selector de color de ${f.label}`}
          value={ok ? text.toLowerCase() : '#000000'}
          disabled={f.disabled}
          onChange={(e) => onChange(e.target.value)}
          className={cx(
            'absolute top-1/2 left-3 size-6 -translate-y-1/2 cursor-pointer appearance-none rounded-full border border-border-strong bg-transparent p-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus disabled:cursor-not-allowed [&::-webkit-color-swatch]:rounded-full [&::-webkit-color-swatch]:border-0 [&::-webkit-color-swatch-wrapper]:p-0',
            !ok && 'opacity-40',
          )}
        />
        <input
          id={id}
          name={f.id}
          type="text"
          autoComplete="off"
          spellCheck={false}
          placeholder={f.placeholder ?? '#rrggbb'}
          value={text}
          disabled={f.disabled}
          {...invalid(id, error)}
          onChange={(e) => onChange(maskHex(e.target.value))}
          className={cx(
            BOX,
            'pl-12 tabular-nums',
            f.clearable ? 'pr-10' : 'pr-4',
            border(error),
          )}
        />
        <Clear
          show={Boolean(f.clearable) && !f.disabled && text !== ''}
          label={f.label}
          onClick={() => onChange('')}
        />
      </div>
      <FieldNote id={id} description={f.description} error={error} />
    </div>
  )
}

/* ---------- select / multi-select ---------- */

/**
 * Select propio (combobox + listbox): la lista se abre debajo, dentro del flujo del diálogo (no la recorta el scroll),
 * con spring. El foco queda en el disparador y `aria-activedescendant` marca la opción. ↑ ↓ Inicio Fin mueven,
 * Enter / Espacio eligen, Escape cierra la lista sin cerrar el diálogo. Con `searchable`, la lista trae una caja de
 * filtro que toma el foco (↑ ↓ Enter Escape siguen valiendo ahí). Con `clearable`, un botón vacía el valor.
 */
export function SelectField(props: ControlProps) {
  return <ListboxField {...props} multiple={false} />
}

/**
 * Select de varias opciones: igual que `SelectField` pero la lista queda abierta al elegir (Enter / Espacio alternan),
 * `maxSelected` bloquea las altas al llegar al tope y el disparador resume lo elegido.
 */
export function MultiSelectField(props: ControlProps) {
  return <ListboxField {...props} multiple />
}

function ListboxField({
  field: f,
  value,
  error,
  onChange,
  icons,
  multiple,
}: ControlProps & { multiple: boolean }) {
  const id = useId()
  const listId = `${id}-list`
  const reduce = useReducedMotion()
  const icon = iconOf(f, icons)
  const options = f.options ?? []
  const picked = multiple
    ? Array.isArray(value)
      ? value
      : []
    : typeof value === 'string' && value !== ''
      ? [value]
      : []
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const visible = f.searchable ? filterOptions(options, query) : options
  const firstPicked = visible.findIndex((o) => picked.includes(o.value))
  const [active, setActive] = useState(Math.max(0, firstPicked))
  const wrap = useRef<HTMLDivElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const search = useRef<HTMLInputElement>(null)
  const full =
    multiple && f.maxSelected !== undefined && picked.length >= f.maxSelected

  // Click afuera cierra.
  useEffect(() => {
    if (!open) return
    const onDown = (e: globalThis.PointerEvent) => {
      if (!wrap.current?.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('pointerdown', onDown)
    return () => document.removeEventListener('pointerdown', onDown)
  }, [open])

  // Abierto y con filtro: el foco pasa a la caja de búsqueda.
  useEffect(() => {
    if (open && f.searchable) search.current?.focus()
  }, [open, f.searchable])

  // La opción activa siempre a la vista (la lista tiene alto máximo).
  useEffect(() => {
    if (!open) return
    document
      .getElementById(`${listId}-${active}`)
      ?.scrollIntoView?.({ block: 'nearest' })
  }, [open, active, listId])

  const show = () => {
    setQuery('')
    setActive(
      Math.max(
        0,
        options.findIndex((o) => picked.includes(o.value)),
      ),
    )
    setOpen(true)
  }
  const close = () => {
    const fromSearch = document.activeElement === search.current
    setOpen(false)
    setQuery('')
    if (fromSearch) trigger.current?.focus()
  }
  const choose = (i: number) => {
    const o = visible[i]
    if (!o) return
    if (multiple) {
      onChange(toggleOption(picked, o.value, f.maxSelected))
      return
    }
    onChange(o.value)
    close()
  }
  const onKeyDown = (e: KeyboardEvent<HTMLElement>) => {
    const inSearch = e.currentTarget === search.current
    const last = visible.length - 1
    switch (e.key) {
      case 'ArrowDown':
        if (!open) show()
        else setActive((a) => Math.min(last, a + 1))
        break
      case 'ArrowUp':
        if (!open) show()
        else setActive((a) => Math.max(0, a - 1))
        break
      case 'Home':
        if (!open || inSearch) return
        setActive(0)
        break
      case 'End':
        if (!open || inSearch) return
        setActive(last)
        break
      case ' ':
        if (inSearch) return
        if (open) choose(active)
        else show()
        break
      case 'Enter':
        if (open) choose(active)
        else show()
        break
      case 'Escape':
        if (!open) return
        close()
        e.stopPropagation()
        break
      case 'Tab':
        setOpen(false)
        return
      default:
        return
    }
    e.preventDefault()
  }

  const labels = picked.flatMap((v) => {
    const o = options.find((x) => x.value === v)
    return o ? [o.label] : []
  })
  const summary = labels.join(', ')
  const clearable = Boolean(f.clearable) && !f.disabled && picked.length > 0
  const rightPad = clearable ? 'pr-16' : 'pr-4'

  return (
    <div ref={wrap} className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-label text-ink">
        {fieldLabel(f)}
      </label>
      <div className="relative">
        <Lead icon={icon} />
        <button
          ref={trigger}
          id={id}
          name={f.id}
          type="button"
          role="combobox"
          value={picked.join(',')}
          disabled={f.disabled}
          aria-haspopup="listbox"
          aria-expanded={open}
          aria-controls={listId}
          aria-activedescendant={
            open && !f.searchable ? `${listId}-${active}` : undefined
          }
          {...invalid(id, error)}
          onClick={() => (open ? close() : show())}
          onKeyDown={onKeyDown}
          className={cx(
            BOX,
            icon ? 'pl-10' : 'pl-4',
            rightPad,
            'flex items-center justify-between gap-3 text-left',
            border(error),
          )}
        >
          <span className={summary ? 'truncate' : 'truncate text-ink-subtle'}>
            {summary || (f.placeholder ?? 'Elige una opción')}
          </span>
          <motion.span
            aria-hidden
            animate={{ rotate: open ? 180 : 0 }}
            transition={reduce ? { duration: 0 } : SNAPPY}
            className="grid shrink-0 place-items-center text-ink-muted"
          >
            <ChevronDown size={16} />
          </motion.span>
        </button>
        <Clear
          show={clearable}
          label={f.label}
          className="right-9"
          onClick={() => onChange(multiple ? [] : '')}
        />
      </div>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={reduce ? { duration: 0 } : GENTLE}
            className="overflow-hidden rounded-3xl border border-border bg-surface-sunken"
          >
            {f.searchable && (
              <div className="p-1.5 pb-0">
                <input
                  ref={search}
                  type="text"
                  role="searchbox"
                  aria-label={`Buscar en ${f.label}`}
                  aria-controls={listId}
                  aria-activedescendant={
                    visible.length > 0 ? `${listId}-${active}` : undefined
                  }
                  autoComplete="off"
                  placeholder="Buscar"
                  value={query}
                  onChange={(e) => {
                    setQuery(e.target.value)
                    setActive(0)
                  }}
                  onKeyDown={onKeyDown}
                  className="h-9 w-full rounded-full border border-border-strong bg-surface px-4 text-body text-ink placeholder:text-ink-subtle focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
                />
              </div>
            )}
            <ul
              id={listId}
              role="listbox"
              aria-label={f.label}
              aria-multiselectable={multiple || undefined}
              className="flex max-h-56 flex-col gap-1 overflow-y-auto p-1.5"
            >
              {visible.map((o, i) => {
                const on = picked.includes(o.value)
                const blocked = multiple && full && !on
                return (
                  <li
                    key={o.value}
                    id={`${listId}-${i}`}
                    role="option"
                    aria-selected={on}
                    aria-disabled={blocked || undefined}
                    data-active={i === active || undefined}
                    onPointerEnter={() => setActive(i)}
                    // pointerdown: elige antes de que el click afuera cierre la lista.
                    onPointerDown={(e) => {
                      e.preventDefault()
                      choose(i)
                    }}
                    className="flex h-9 shrink-0 cursor-pointer items-center justify-between gap-3 rounded-full px-3 text-body text-ink aria-disabled:cursor-not-allowed aria-disabled:text-ink-subtle data-active:bg-surface-overlay"
                  >
                    <span className="truncate">{o.label}</span>
                    {on && (
                      <Check size={16} aria-hidden className="text-accent" />
                    )}
                  </li>
                )
              })}
            </ul>
            {visible.length === 0 && (
              <p className="px-4 pb-3 text-body-sm text-ink-muted">
                Sin resultados.
              </p>
            )}
          </motion.div>
        )}
      </AnimatePresence>
      <FieldNote id={id} description={f.description} error={error} />
    </div>
  )
}

/* ---------- checkbox ---------- */

/**
 * La caja del checkbox (solo visual): redondeada, se llena y la tilde se dibuja con spring. La comparten
 * `CheckboxField` y las casillas del menú de lista. `interactive` suma el achique al presionar.
 */
export function CheckMark({
  on,
  invalid: bad = false,
  interactive = false,
}: {
  on: boolean
  invalid?: boolean
  interactive?: boolean
}) {
  const reduce = useReducedMotion()
  return (
    <motion.span
      aria-hidden
      data-checked={on || undefined}
      whileTap={reduce || !interactive ? undefined : { scale: 0.85 }}
      transition={SNAPPY}
      className={cx(
        'grid size-6 shrink-0 place-items-center rounded-lg border-2 transition-colors duration-(--duration-fast) peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-focus motion-reduce:transition-none',
        on
          ? 'border-accent-fill bg-accent-fill text-on-accent'
          : bad
            ? 'border-danger bg-surface-sunken'
            : 'border-border-strong bg-surface-sunken',
      )}
    >
      <svg viewBox="0 0 24 24" className="size-4" fill="none">
        <motion.path
          d="M5 12.5l4.5 4.5L19 7.5"
          stroke="currentColor"
          strokeWidth={3}
          strokeLinecap="round"
          strokeLinejoin="round"
          initial={false}
          animate={{ pathLength: on ? 1 : 0, opacity: on ? 1 : 0 }}
          transition={reduce ? { duration: 0 } : SNAPPY}
        />
      </svg>
    </motion.span>
  )
}

/**
 * Checkbox propio sobre el input nativo (que sigue siendo el control accesible): `CheckMark` como caja. Presionar la
 * achica un poco.
 */
export function CheckboxField({
  field: f,
  value,
  error,
  onChange,
}: ControlProps) {
  const id = useId()
  const on = value === true
  return (
    <div className="flex flex-col gap-1.5">
      <label
        htmlFor={id}
        className={cx(
          'flex w-fit items-center gap-3 text-label text-ink',
          f.disabled ? 'cursor-not-allowed opacity-50' : 'cursor-pointer',
        )}
      >
        <input
          id={id}
          name={f.id}
          type="checkbox"
          checked={on}
          disabled={f.disabled}
          {...invalid(id, error)}
          onChange={(e) => onChange(e.target.checked)}
          className="peer sr-only"
        />
        <CheckMark on={on} invalid={Boolean(error)} interactive={!f.disabled} />
        {f.label}
      </label>
      <FieldNote id={id} description={f.description} error={error} />
    </div>
  )
}
