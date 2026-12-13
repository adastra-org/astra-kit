import { emitNui } from './events'
import { fetchNui } from './fetch'
import { useNuiEvent } from './hooks'

/*
 * Contrato de las primitivas de UI (notificación, progreso, text UI, menú de contexto, input, alerta, skill check, radial,
 * menú de lista).
 * No depende de ningún framework ni de ox_lib: cualquier script Lua (o TS) que mande estos mensajes las usa.
 *
 *   Lua -> UI   SendNUIMessage({ action = 'notify:show', data = { ... } })        (NuiPrimitiveActions)
 *   UI -> Lua   RegisterNUICallback('input:result', function(data, cb) ... end)   (NuiPrimitiveCallbacks)
 */

// ---------------------------------------------------------------------------------------------------------------------
// Datos
// ---------------------------------------------------------------------------------------------------------------------

export type NotifyType = 'success' | 'info' | 'warning' | 'error'

export interface NotifyData {
  /** Repetir un `id` reemplaza la notificación en lugar de apilar otra. Sin `id`, se genera uno. */
  id?: string
  /** Default `info`. */
  type?: NotifyType
  title?: string
  description: string
  /** Milisegundos visible. Default 4000; `0` = no se cierra sola. */
  duration?: number
  /** Clave de ícono (mapa `icons` del host). Reemplaza el ícono del tipo; sin entrada en el mapa queda el del tipo. */
  icon?: string
}

export interface ProgressData {
  id: string
  /** Barra pill o círculo con anillo. Default `bar`. */
  kind?: 'bar' | 'circle'
  label?: string
  /** Milisegundos hasta completar. */
  duration: number
  /** Se puede cancelar con `cancelKey`. Default `false`. */
  canCancel?: boolean
  /** Tecla que cancela (`KeyboardEvent.key`, sin distinguir mayúsculas). Default `x`. */
  cancelKey?: string
}

export interface TextUiData {
  /** Tecla a mostrar como `Kbd`, p. ej. `E`. Sin tecla, solo texto. */
  key?: string
  text: string
  /** Clave de ícono (mapa `icons` del host), a la izquierda del texto cuando no hay `key`. */
  icon?: string
  /** Color de la pill según el lugar: `safe` (zona protegida), `danger` (zona roja), `info`. Sin tono, neutra. */
  tone?: TextUiTone
}

export type TextUiTone = 'safe' | 'danger' | 'info'

export interface ContextMetadata {
  label: string
  value: string | number
  /** Clave de ícono (mapa `icons` del host), a la izquierda del dato. */
  icon?: string
}

/** Peso de una acción: `accent` la destaca, `warning` pide atención (vender, entregar), `danger` es destructiva. */
export type ContextTone = 'accent' | 'warning' | 'danger'

export interface ContextItem {
  /** Estable dentro del menú: es lo que vuelve a Lua en `context:select`. */
  id: string
  label: string
  description?: string
  /** Clave de ícono; la resuelve la app con el mapa `icons` del host (lucide-react). */
  icon?: string
  disabled?: boolean
  /** Acción importante: color propio. Sin tono, neutra. */
  tone?: ContextTone
  metadata?: ContextMetadata[]
  /** 0 a 100: barra fina bajo la etiqueta. */
  progress?: number
  /** Fila informativa: no se enfoca como acción, no se elige y no tiene hover. */
  readOnly?: boolean
  /** Submenú: si tiene `items`, el ítem navega en vez de seleccionar. */
  items?: ContextItem[]
}

export interface ContextMenuData {
  id: string
  title: string
  items: ContextItem[]
  /** Default `true`. Con `false` no hay botón de cerrar y Escape no hace nada en la raíz (en un submenú sigue volviendo). */
  canClose?: boolean
}

export type InputFieldType =
  | 'text'
  | 'number'
  | 'select'
  | 'checkbox'
  | 'date'
  | 'textarea'
  | 'slider'
  | 'multi-select'
  | 'time'
  | 'date-range'
  | 'color'

export interface InputOption {
  value: string
  label: string
}

export interface InputField {
  /** Clave del valor en `input:result`. */
  id: string
  type: InputFieldType
  label: string
  description?: string
  required?: boolean
  placeholder?: string
  /**
   * `text`/`textarea`/`select`: string; `number`/`slider`: number; `checkbox`: boolean; `date`: `YYYY-MM-DD`; `time`:
   * `HH:mm`; `color`: `#rrggbb`; `multi-select`: `string[]` de `value`; `date-range`: `[desde, hasta]` en `YYYY-MM-DD`.
   */
  default?: string | number | boolean | string[]
  /** `select` y `multi-select`. */
  options?: InputOption[]
  /** `number` y `slider`. */
  min?: number
  max?: number
  step?: number
  /** `text`: oculta lo que se escribe. */
  password?: boolean
  /** El campo se ve y se envía con su valor por defecto, pero no se edita. */
  disabled?: boolean
  /** `text` y `textarea`. */
  minLength?: number
  maxLength?: number
  /** Clave de ícono (mapa `icons` del host), a la izquierda del campo. No aplica a `slider`, `checkbox`, `date-range` ni `color`. */
  icon?: string
  /** `select` y `multi-select`: caja de filtro dentro de la lista. */
  searchable?: boolean
  /** Botón "Vaciar" (`text`, `textarea`, `select`, `multi-select`, `date`, `date-range`, `time`, `color`). */
  clearable?: boolean
  /** `multi-select`: máximo de opciones elegidas. */
  maxSelected?: number
  /** `textarea`: líneas visibles. Default 3. */
  rows?: number
}

export interface InputDialogData {
  id: string
  title: string
  fields: InputField[]
  confirmLabel?: string
  cancelLabel?: string
  /** Default `true`. Con `false` no hay botón de cancelar y Escape no cierra: solo se sale enviando el formulario. */
  allowCancel?: boolean
}

/** `multi-select` y `date-range` devuelven `string[]` (el rango, siempre de largo 2). */
export type InputValue = string | number | boolean | string[] | null

export interface AlertData {
  id: string
  title: string
  content?: string
  confirmLabel?: string
  cancelLabel?: string
  /** Muestra el botón de cancelar. Default `true`. Sin cancelar, es un aviso con un solo botón. */
  cancel?: boolean
  /** Acción destructiva: el botón de confirmar va en `danger`. */
  danger?: boolean
  /** Milisegundos hasta cerrarse sola con `alert:result` `'timeout'`. Sin valor, no vence. */
  timeout?: number
}

export type SkillDifficulty = 'easy' | 'medium' | 'hard'

/** Ronda a medida: `areaSize` en grados de la zona, `speedMultiplier` sobre la velocidad de `easy` (2 = el doble de rápido). */
export interface SkillCustomRound {
  areaSize: number
  speedMultiplier: number
}

export type SkillRound = SkillDifficulty | SkillCustomRound

export interface SkillCheckData {
  id: string
  /** Una ronda por entrada, en orden. Default `['easy']`. */
  rounds?: SkillRound[]
  /** Teclas válidas (`KeyboardEvent.key`). Default `['e']`. */
  keys?: string[]
}

export interface RadialItem {
  id: string
  label: string
  icon?: string
  disabled?: boolean
  /** Elegirlo avisa a Lua (`radial:select`) pero el radial no se cierra. */
  keepOpen?: boolean
  /** Submenú: el centro pasa a "volver". */
  items?: RadialItem[]
}

export interface RadialData {
  id: string
  items: RadialItem[]
}

/** Valor de un ítem con `values`: texto suelto o con descripción propia. */
export type ListMenuValue = string | { label: string; description?: string }

export interface ListMenuItem {
  /** Estable dentro del menú: vuelve a Lua en `menu:select` y `menu:change` como `itemId`. */
  id: string
  label: string
  description?: string
  /** Clave de ícono (mapa `icons` del host). */
  icon?: string
  /** Valores recorribles con ← →: se muestran como `‹ valor ›`. */
  values?: ListMenuValue[]
  /** Valor inicial de `values` (0-based). Default 0. */
  defaultIndex?: number
  /** Presente = es una casilla: Enter / click la alterna y no cierra el menú. */
  checked?: boolean
  /** 0 a 100: barra fina bajo la etiqueta. */
  progress?: number
  /** Default `true`: elegir cierra el menú. Con `false` se queda abierto. */
  close?: boolean
}

export interface ListMenuData {
  id: string
  title: string
  items: ListMenuItem[]
  /** Ítem seleccionado al abrir (0-based). Default 0. */
  startIndex?: number
  /** Default `true`. Con `false`, Escape y `back` no cierran el menú. */
  canClose?: boolean
}

export type ListMenuKey = 'up' | 'down' | 'left' | 'right' | 'enter' | 'back'

/** Por qué se cerró un menú de lista desde la UI: tecla o ítem elegido. (Un cierre mandado por Lua no avisa de vuelta.) */
export type ListMenuCloseReason = 'escape' | 'back' | 'select'

/** `index` 0-based; `valueIndex` (0-based) solo si el ítem tiene `values`; `checked` solo si es casilla. */
export interface ListMenuEvent {
  id: string
  index: number
  itemId: string
  valueIndex?: number
  checked?: boolean
}

/** Qué cambió en un `menu:change`: la selección (`move`), el valor de `values` (`value`) o una casilla (`check`). */
export type ListMenuChangeCause = 'move' | 'value' | 'check'

export type ListMenuChangeEvent = ListMenuEvent & { cause: ListMenuChangeCause }

// ---------------------------------------------------------------------------------------------------------------------
// Mensajes
// ---------------------------------------------------------------------------------------------------------------------

/** Lua -> UI: `{ action, data }`. */
export interface NuiPrimitiveActions {
  'notify:show': NotifyData
  'notify:dismiss': { id: string }
  'progress:start': ProgressData
  /** Cancela desde Lua (sin `id`, la que esté en curso). */
  'progress:cancel': { id?: string } | undefined
  'textui:show': TextUiData
  'textui:hide': undefined
  'context:open': ContextMenuData
  'context:close': undefined
  'input:open': InputDialogData
  'input:close': undefined
  'alert:open': AlertData
  'alert:close': undefined
  'skillcheck:start': SkillCheckData
  /** Tecla reenviada desde Lua, para cuando la NUI no tiene el teclado (ver README: foco). */
  'skillcheck:input': { key: string }
  'skillcheck:cancel': undefined
  'radial:open': RadialData
  'radial:close': undefined
  'menu:open': ListMenuData
  'menu:close': undefined
  /** Tecla reenviada desde Lua, para cuando la NUI no tiene el teclado (mismo criterio que `skillcheck:input`). */
  'menu:key': { key: ListMenuKey }
}

export type ProgressStatus = 'completed' | 'cancelled'

/** `timeout`: venció `AlertData.timeout` sin que el jugador respondiera. */
export type AlertResult = 'confirm' | 'cancel' | 'timeout'

/** UI -> Lua: `RegisterNUICallback(event, ...)`. Siempre hay que responder con `cb({})`. */
export interface NuiPrimitiveCallbacks {
  'progress:end': { id: string; status: ProgressStatus }
  /** `path`: ids desde el menú raíz hasta el ítem elegido (los submenús suman un id por nivel). */
  'context:select': { id: string; path: string[] }
  'context:close': { id: string }
  /** `values` es `null` si se canceló. */
  'input:result': { id: string; values: Record<string, InputValue> | null }
  'alert:result': { id: string; result: AlertResult }
  'skillcheck:result': { id: string; success: boolean }
  'radial:select': { id: string; path: string[] }
  'radial:close': { id: string }
  /** Elegir un ítem (Enter / click). Si el ítem cierra el menú, `menu:close` con `reason: 'select'` llega después. */
  'menu:select': ListMenuEvent
  /** Cambió la selección, el valor de `values` (← →) o una casilla. */
  'menu:change': ListMenuChangeEvent
  'menu:close': { id: string; reason: ListMenuCloseReason }
}

export type NuiPrimitiveAction = keyof NuiPrimitiveActions
export type NuiPrimitiveCallback = keyof NuiPrimitiveCallbacks

type Payload<D> = undefined extends D ? [data?: D] : [data: D]

/** Despacha un mensaje Lua -> UI tipado (para el navegador, tests y el lab). */
export function emitPrimitive<A extends NuiPrimitiveAction>(
  action: A,
  ...data: Payload<NuiPrimitiveActions[A]>
): void {
  emitNui(action, data[0])
}

/** `useNuiEvent` tipado con el contrato. */
export function usePrimitiveEvent<A extends NuiPrimitiveAction>(
  action: A,
  handler: (data: NuiPrimitiveActions[A]) => void,
): void {
  useNuiEvent<NuiPrimitiveActions[A]>(action, handler)
}

/** `fetchNui` tipado con el contrato. Un fallo del callback se loguea: la UI no se cuelga por Lua. */
export function callbackPrimitive<E extends NuiPrimitiveCallback>(
  event: E,
  data: NuiPrimitiveCallbacks[E],
): void {
  fetchNui(event, data).catch((error) =>
    console.error(`[nui] ${event} falló`, error),
  )
}

// ---------------------------------------------------------------------------------------------------------------------
// Normalización: lo que llega de Lua no es confiable (números como string, campos faltantes, tipos inválidos).
// ---------------------------------------------------------------------------------------------------------------------

export const NOTIFY_TYPES: readonly NotifyType[] = [
  'success',
  'info',
  'warning',
  'error',
]
export const NOTIFY_DURATION = 4000
export const PROGRESS_CANCEL_KEY = 'x'
export const SKILL_KEY = 'e'

let seq = 0
/** Id único dentro de la sesión de la UI. */
export function nextPrimitiveId(prefix = 'p'): string {
  seq += 1
  return `${prefix}-${seq}`
}

function num(v: unknown, fallback: number): number {
  const n = typeof v === 'string' ? Number(v) : v
  return typeof n === 'number' && Number.isFinite(n) ? n : fallback
}

export type NotifyNormalized = Required<Omit<NotifyData, 'title' | 'icon'>> & {
  title?: string
  icon?: string
}

export function normalizeNotify(d: NotifyData): NotifyNormalized {
  return {
    id: d.id ? String(d.id) : nextPrimitiveId('notify'),
    type: NOTIFY_TYPES.includes(d.type as NotifyType)
      ? (d.type as NotifyType)
      : 'info',
    title: d.title ? String(d.title) : undefined,
    description: String(d.description ?? ''),
    duration: Math.max(0, num(d.duration, NOTIFY_DURATION)),
    icon: d.icon ? String(d.icon) : undefined,
  }
}

export type ProgressNormalized = Required<Omit<ProgressData, 'label'>> & {
  label?: string
}

export function normalizeProgress(d: ProgressData): ProgressNormalized {
  return {
    id: String(d.id),
    kind: d.kind === 'circle' ? 'circle' : 'bar',
    label: d.label ? String(d.label) : undefined,
    // Mínimo 50 ms: una duración 0 o negativa completaría antes de pintar.
    duration: Math.max(50, num(d.duration, 1000)),
    canCancel: d.canCancel === true,
    cancelKey: (d.cancelKey || PROGRESS_CANCEL_KEY).toLowerCase(),
  }
}

export type SkillCheckNormalized = {
  id: string
  rounds: SkillRound[]
  keys: string[]
}

const SKILL_LEVELS: readonly SkillDifficulty[] = ['easy', 'medium', 'hard']

/** Una ronda válida o `null`. Las a medida se descartan si sus números no son finitos y positivos. */
function skillRound(r: unknown): SkillRound | null {
  if (typeof r === 'string')
    return SKILL_LEVELS.includes(r as SkillDifficulty)
      ? (r as SkillDifficulty)
      : null
  if (r && typeof r === 'object') {
    const areaSize = num((r as SkillCustomRound).areaSize, NaN)
    const speedMultiplier = num((r as SkillCustomRound).speedMultiplier, NaN)
    if (areaSize > 0 && speedMultiplier > 0)
      return { areaSize, speedMultiplier }
  }
  return null
}

export function normalizeSkillCheck(d: SkillCheckData): SkillCheckNormalized {
  const rounds = (d.rounds ?? []).flatMap((r) => {
    const round = skillRound(r)
    return round ? [round] : []
  })
  const keys = (d.keys ?? [])
    .map((k) => String(k).toLowerCase())
    .filter(Boolean)
  return {
    id: String(d.id),
    rounds: rounds.length ? rounds : ['easy'],
    keys: keys.length ? keys : [SKILL_KEY],
  }
}
