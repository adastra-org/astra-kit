import {
  callbackPrimitive,
  normalizeProgress,
  normalizeSkillCheck,
  usePrimitiveEvent,
  useScreenBlur,
  type AlertData,
  type ContextMenuData,
  type InputDialogData,
  type ListMenuData,
  type ProgressNormalized,
  type ProgressStatus,
  type RadialData,
  type SkillCheckNormalized,
  type TextUiData,
} from '@adastrarp/nui'
import { useCallback, useRef, useState } from 'react'
import { Reveal } from '../Reveal'
import { Alert } from './Alert'
import { ContextMenu } from './ContextMenu'
import { InputDialog } from './InputDialog'
import { ListMenu } from './ListMenu'
import { LIST_MENU_KEYS } from './listMenuLogic'
import { Notifications } from './Notifications'
import { Progress } from './Progress'
import { Radial } from './Radial'
import type { IconMap } from './shared'
import { SkillCheck } from './SkillCheck'
import { TextUi } from './TextUi'
import { useNotifications } from './useNotifications'

export interface NuiPrimitivesProps {
  /** Íconos por clave para los datos de Lua (`icon: "car"`). Ver `IconMap`. */
  icons?: IconMap
}

/**
 * Conecta el contrato de mensajes de `@adastrarp/nui` con los componentes: monta una vez en la raíz de la NUI y Lua
 * maneja todo con `SendNUIMessage`. Cada primitiva también se puede usar suelta, sin este host.
 */
export function NuiPrimitives({ icons }: NuiPrimitivesProps = {}) {
  const toasts = useNotifications()
  usePrimitiveEvent('notify:show', (d) => toasts.notify(d))
  usePrimitiveEvent('notify:dismiss', (d) => toasts.dismiss(d.id))

  // Una sola barra a la vez: una nueva cancela la anterior (Lua recibe `cancelled` con el id viejo).
  const [progress, setProgress] = useState<ProgressNormalized | null>(null)
  const active = useRef<ProgressNormalized | null>(null)
  const endProgress = useCallback((id: string, status: ProgressStatus) => {
    if (active.current?.id !== id) return
    active.current = null
    setProgress(null)
    void callbackPrimitive('progress:end', { id, status })
  }, [])
  usePrimitiveEvent('progress:start', (d) => {
    const prev = active.current
    if (prev)
      void callbackPrimitive('progress:end', {
        id: prev.id,
        status: 'cancelled',
      })
    const next = normalizeProgress(d)
    active.current = next
    setProgress(next)
  })
  usePrimitiveEvent('progress:cancel', (d) => {
    const cur = active.current
    if (cur && (!d?.id || d.id === cur.id)) endProgress(cur.id, 'cancelled')
  })

  // Text UI: una sola pill; `hide` conserva el último texto mientras `Reveal` la saca.
  const [textUi, setTextUi] = useState<TextUiData | null>(null)
  const [textUiOpen, setTextUiOpen] = useState(false)
  usePrimitiveEvent('textui:show', (d) => {
    setTextUi(d)
    setTextUiOpen(true)
  })
  usePrimitiveEvent('textui:hide', () => setTextUiOpen(false))

  // Menú de contexto: modal, con blur del mundo. Elegir o cerrar avisa a Lua; Lua decide si abre otro.
  const [menu, setMenu] = useState<ContextMenuData | null>(null)
  const [menuOpen, setMenuOpen] = useState(false)
  usePrimitiveEvent('context:open', (d) => {
    setMenu(d)
    setMenuOpen(true)
  })
  usePrimitiveEvent('context:close', () => setMenuOpen(false))

  // Diálogos modales: input y alerta. Cada uno responde a Lua una vez y se cierra.
  const [input, setInput] = useState<InputDialogData | null>(null)
  const [inputOpen, setInputOpen] = useState(false)
  usePrimitiveEvent('input:open', (d) => {
    setInput(d)
    setInputOpen(true)
  })
  usePrimitiveEvent('input:close', () => setInputOpen(false))
  const [alert, setAlert] = useState<AlertData | null>(null)
  const [alertOpen, setAlertOpen] = useState(false)
  usePrimitiveEvent('alert:open', (d) => {
    setAlert(d)
    setAlertOpen(true)
  })
  usePrimitiveEvent('alert:close', () => setAlertOpen(false))

  // Radial: modal como el menú de contexto, con blur. Elegir o cerrar avisa a Lua.
  const [radial, setRadial] = useState<RadialData | null>(null)
  const [radialOpen, setRadialOpen] = useState(false)
  usePrimitiveEvent('radial:open', (d) => {
    setRadial(d)
    setRadialOpen(true)
  })
  usePrimitiveEvent('radial:close', () => setRadialOpen(false))
  useScreenBlur(menuOpen || inputOpen || alertOpen || radialOpen)

  // Menú de lista: no modal (sin blur ni scrim: el jugador sigue jugando). Elegir, cambiar y cerrar avisan a Lua. Un
  // `menu:open` nuevo reemplaza al abierto sin avisar su cierre: Lua sabe que lo reemplazó.
  const [list, setList] = useState<(ListMenuData & { run: number }) | null>(
    null,
  )
  const [listOpen, setListOpen] = useState(false)
  const listRun = useRef(0)
  // Menú abierto ahora: se lee por ref porque Lua puede mandar `open` y `close` en el mismo tick, antes de un render.
  const listActive = useRef<string | null>(null)
  usePrimitiveEvent('menu:open', (d) => {
    listRun.current += 1
    listActive.current = d.id
    setList({ ...d, run: listRun.current })
    setListOpen(true)
  })
  usePrimitiveEvent('menu:close', () => {
    const id = listActive.current
    if (id === null) return
    listActive.current = null
    setListOpen(false)
    // Sin callback: Lua ya sabe que lo cerró (igual que `context:close` y `radial:close`).
  })
  usePrimitiveEvent('menu:key', (d) => {
    const key = LIST_MENU_KEYS[d.key]
    if (listActive.current !== null && key)
      window.dispatchEvent(new KeyboardEvent('keydown', { key }))
  })

  // Skill check: sin blur ni modal (el jugador sigue viendo el mundo). Una prueba a la vez; una nueva falla la anterior.
  // `skillcheck:input` reenvía la tecla como `keydown` cuando la NUI no tiene el teclado.
  const [skill, setSkill] = useState<SkillCheckNormalized | null>(null)
  const skillRef = useRef<SkillCheckNormalized | null>(null)
  const endSkill = useCallback((id: string, success: boolean) => {
    if (skillRef.current?.id !== id) return
    skillRef.current = null
    setSkill(null)
    void callbackPrimitive('skillcheck:result', { id, success })
  }, [])
  usePrimitiveEvent('skillcheck:start', (d) => {
    const prev = skillRef.current
    if (prev)
      void callbackPrimitive('skillcheck:result', {
        id: prev.id,
        success: false,
      })
    const next = normalizeSkillCheck(d)
    skillRef.current = next
    setSkill(next)
  })
  usePrimitiveEvent('skillcheck:input', (d) => {
    if (skillRef.current)
      window.dispatchEvent(new KeyboardEvent('keydown', { key: d.key }))
  })
  usePrimitiveEvent('skillcheck:cancel', () => {
    const cur = skillRef.current
    if (cur) endSkill(cur.id, false)
  })

  return (
    <>
      <Notifications items={toasts.items} icons={icons} />
      {skill && (
        <div
          data-adastra="SkillCheckHost"
          className="pointer-events-none fixed top-1/2 left-1/2 z-40 -translate-x-1/2 -translate-y-1/2"
        >
          <SkillCheck
            key={skill.id}
            data={skill}
            onResult={(ok) => endSkill(skill.id, ok)}
          />
        </div>
      )}
      <Reveal open={inputOpen} className="fixed inset-0 z-50">
        {input && (
          <InputDialog
            key={input.id}
            data={input}
            icons={icons}
            onResult={(values) => {
              setInputOpen(false)
              void callbackPrimitive('input:result', { id: input.id, values })
            }}
          />
        )}
      </Reveal>
      <Reveal open={alertOpen} className="fixed inset-0 z-50">
        {alert && (
          <Alert
            key={alert.id}
            data={alert}
            onResult={(result) => {
              setAlertOpen(false)
              void callbackPrimitive('alert:result', { id: alert.id, result })
            }}
          />
        )}
      </Reveal>
      <Reveal
        open={radialOpen}
        className="fixed top-1/2 left-1/2 z-50 -translate-x-1/2 -translate-y-1/2"
      >
        {radial && (
          <Radial
            key={radial.id}
            data={radial}
            icons={icons}
            onSelect={(path, keepOpen) => {
              if (!keepOpen) setRadialOpen(false)
              void callbackPrimitive('radial:select', { id: radial.id, path })
            }}
            onClose={() => {
              setRadialOpen(false)
              void callbackPrimitive('radial:close', { id: radial.id })
            }}
          />
        )}
      </Reveal>
      <Reveal
        open={menuOpen}
        className="fixed top-1/2 left-1/2 z-50 -translate-x-1/2 -translate-y-1/2"
      >
        {menu && (
          <ContextMenu
            key={menu.id}
            data={menu}
            icons={icons}
            onSelect={(path) => {
              setMenuOpen(false)
              void callbackPrimitive('context:select', { id: menu.id, path })
            }}
            onClose={() => {
              setMenuOpen(false)
              void callbackPrimitive('context:close', { id: menu.id })
            }}
          />
        )}
      </Reveal>
      <Reveal
        open={listOpen}
        className="fixed top-1/2 left-6 z-40 -translate-y-1/2"
      >
        {list && (
          <ListMenu
            key={`${list.id}:${list.run}`}
            data={list}
            icons={icons}
            onSelect={(e) => void callbackPrimitive('menu:select', e)}
            onChange={(e) => void callbackPrimitive('menu:change', e)}
            onClose={(reason) => {
              if (listActive.current !== list.id) return
              listActive.current = null
              setListOpen(false)
              void callbackPrimitive('menu:close', { id: list.id, reason })
            }}
          />
        )}
      </Reveal>
      <Reveal
        open={textUiOpen}
        className="pointer-events-none fixed bottom-1/3 left-1/2 z-40 -translate-x-1/2"
      >
        {textUi && <TextUi data={textUi} icons={icons} />}
      </Reveal>
      {progress && (
        <div
          data-adastra="ProgressHost"
          className="pointer-events-none fixed inset-x-0 bottom-24 z-40 flex justify-center"
        >
          <Progress
            key={progress.id}
            data={progress}
            onEnd={(status) => endProgress(progress.id, status)}
          />
        </div>
      )}
    </>
  )
}
