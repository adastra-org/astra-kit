import {
  emitPrimitive,
  nextPrimitiveId,
  type ListMenuKey,
  type NotifyType,
} from '@adastrarp/nui'
import { Button } from '@adastrarp/ui'
import type { ReactNode } from 'react'

const TYPES: { id: NotifyType; label: string; title?: string; text: string }[] =
  [
    {
      id: 'success',
      label: 'Éxito',
      title: 'Banco',
      text: 'Depósito acreditado: $1.250',
    },
    { id: 'info', label: 'Info', text: 'Tienes una llamada perdida.' },
    {
      id: 'warning',
      label: 'Aviso',
      title: 'Combustible',
      text: 'Queda menos de un cuarto de tanque.',
    },
    {
      id: 'error',
      label: 'Error',
      title: 'No se pudo pagar',
      text: 'No tienes saldo suficiente para completar esta compra. Revisa tu cuenta e inténtalo de nuevo.',
    },
  ]

export function Group({
  label,
  children,
}: {
  label: string
  children: ReactNode
}) {
  return (
    <div className="flex flex-col gap-2">
      <p className="text-eyebrow">{label}</p>
      <div className="flex flex-wrap gap-2">{children}</div>
    </div>
  )
}

export function NotificationGroup() {
  return (
    <Group label="Notificación">
      {TYPES.map((t) => (
        <Button
          key={t.id}
          size="sm"
          onClick={() =>
            emitPrimitive('notify:show', {
              type: t.id,
              title: t.title,
              description: t.text,
            })
          }
        >
          {t.label}
        </Button>
      ))}
      <Button
        size="sm"
        onClick={() =>
          emitPrimitive('notify:show', {
            type: 'info',
            title: 'Garaje',
            description: 'Tu auto está listo para salir.',
            icon: 'car',
          })
        }
      >
        Con ícono
      </Button>
      <Button
        size="sm"
        variant="ghost"
        onClick={() =>
          emitPrimitive('notify:show', {
            id: 'fija',
            type: 'info',
            description: 'No se cierra sola (duration 0)',
            duration: 0,
          })
        }
      >
        Fija
      </Button>
      <Button
        size="sm"
        variant="ghost"
        onClick={() => emitPrimitive('notify:dismiss', { id: 'fija' })}
      >
        Quitar fija
      </Button>
    </Group>
  )
}

export function ProgressGroup() {
  return (
    <Group label="Progreso">
      <Button
        size="sm"
        onClick={() =>
          emitPrimitive('progress:start', {
            id: nextPrimitiveId('progress'),
            label: 'Reparando motor',
            duration: 4000,
          })
        }
      >
        Barra
      </Button>
      <Button
        size="sm"
        onClick={() =>
          emitPrimitive('progress:start', {
            id: nextPrimitiveId('progress'),
            kind: 'circle',
            label: 'Abriendo cerradura',
            duration: 4000,
          })
        }
      >
        Círculo
      </Button>
      <Button
        size="sm"
        onClick={() =>
          emitPrimitive('progress:start', {
            id: nextPrimitiveId('progress'),
            label: 'Cancelable',
            duration: 6000,
            canCancel: true,
            cancelKey: 'x',
          })
        }
      >
        Cancelable (X)
      </Button>
      <Button
        size="sm"
        variant="ghost"
        onClick={() => emitPrimitive('progress:cancel', undefined)}
      >
        Cancelar desde Lua
      </Button>
    </Group>
  )
}

export function TextUiGroup() {
  return (
    <Group label="Text UI">
      <Button
        size="sm"
        onClick={() =>
          emitPrimitive('textui:show', { key: 'E', text: 'Abrir puerta' })
        }
      >
        [E] Abrir
      </Button>
      <Button
        size="sm"
        onClick={() =>
          emitPrimitive('textui:show', { text: 'Zona segura', tone: 'safe' })
        }
      >
        Sin tecla
      </Button>
      <Button
        size="sm"
        onClick={() =>
          emitPrimitive('textui:show', { icon: 'car', text: 'Garaje público' })
        }
      >
        Con ícono
      </Button>
      <Button
        size="sm"
        variant="ghost"
        onClick={() => emitPrimitive('textui:hide', undefined)}
      >
        Ocultar
      </Button>
    </Group>
  )
}

export function ContextMenuGroup() {
  return (
    <Group label="Menú de contexto">
      <Button
        size="sm"
        onClick={() =>
          emitPrimitive('context:open', {
            id: 'garaje',
            title: 'Garaje',
            items: [
              {
                id: 'sacar',
                label: 'Sacar vehículo',
                description: 'Aparece en la salida del garaje',
                icon: 'car',
              },
              {
                id: 'estado',
                label: 'Estado',
                description: 'Motor y carrocería',
                icon: 'gauge',
                metadata: [
                  { label: 'Salud', value: 87, icon: 'heart' },
                  { label: 'Combustible', value: '62 %', icon: 'fuel' },
                ],
              },
              {
                id: 'mods',
                label: 'Modificaciones',
                description: 'Motor, frenos y turbo',
                icon: 'wrench',
                items: [
                  { id: 'motor', label: 'Motor', description: 'Nivel 2 de 4' },
                  {
                    id: 'frenos',
                    label: 'Frenos',
                    description: 'Nivel 1 de 3',
                  },
                  {
                    id: 'turbo',
                    label: 'Turbo',
                    description: 'Requiere motor nivel 3',
                    disabled: true,
                  },
                ],
              },
              {
                id: 'vender',
                label: 'Vender',
                description: 'Se transfiere al concesionario',
                icon: 'banknote',
                tone: 'warning',
              },
            ],
          })
        }
      >
        Abrir menú
      </Button>
      <Button
        size="sm"
        onClick={() =>
          emitPrimitive('context:open', {
            id: 'taller',
            title: 'Taller (sin cerrar)',
            canClose: false,
            items: [
              {
                id: 'dueno',
                label: 'Dueño',
                description: 'Faku',
                icon: 'heart',
                readOnly: true,
              },
              {
                id: 'motor',
                label: 'Motor',
                description: 'Desgaste',
                icon: 'wrench',
                progress: 62,
              },
              {
                id: 'frenos',
                label: 'Frenos',
                icon: 'gauge',
                progress: 18,
                tone: 'warning',
              },
              { id: 'salir', label: 'Salir del taller', icon: 'car' },
            ],
          })
        }
      >
        Progreso y solo lectura
      </Button>
      <Button
        size="sm"
        variant="ghost"
        onClick={() => emitPrimitive('context:close', undefined)}
      >
        Cerrar desde Lua
      </Button>
    </Group>
  )
}

export function InputDialogGroup() {
  return (
    <Group label="Input dialog">
      <Button
        size="sm"
        onClick={() =>
          emitPrimitive('input:open', {
            id: 'registro',
            title: 'Registro de vehículo',
            fields: [
              {
                id: 'plate',
                type: 'text',
                label: 'Patente',
                required: true,
                description: 'Tres letras y tres números.',
                placeholder: 'ABC123',
              },
              {
                id: 'seats',
                type: 'number',
                label: 'Asientos',
                min: 1,
                max: 8,
                default: 4,
              },
              {
                id: 'kind',
                type: 'select',
                label: 'Tipo',
                required: true,
                options: [
                  { value: 'auto', label: 'Auto' },
                  { value: 'moto', label: 'Moto' },
                ],
              },
              { id: 'date', type: 'date', label: 'Fecha de compra' },
              { id: 'insured', type: 'checkbox', label: 'Asegurado' },
            ],
          })
        }
      >
        Formulario
      </Button>
      <Button
        size="sm"
        onClick={() =>
          emitPrimitive('input:open', {
            id: 'todo',
            title: 'Todos los campos',
            fields: [
              {
                id: 'user',
                type: 'text',
                label: 'Usuario',
                icon: 'user',
                clearable: true,
                minLength: 3,
                maxLength: 16,
                required: true,
              },
              {
                id: 'pin',
                type: 'text',
                label: 'PIN',
                password: true,
                icon: 'lock',
                maxLength: 6,
              },
              {
                id: 'bio',
                type: 'textarea',
                label: 'Descripción',
                rows: 3,
                maxLength: 120,
                placeholder: 'Cuéntanos algo',
              },
              {
                id: 'vol',
                type: 'slider',
                label: 'Volumen',
                min: 0,
                max: 100,
                step: 5,
                default: 40,
              },
              {
                id: 'tags',
                type: 'multi-select',
                label: 'Servicios',
                searchable: true,
                clearable: true,
                maxSelected: 2,
                description: 'Máximo dos.',
                options: [
                  { value: 'lav', label: 'Lavado' },
                  { value: 'rep', label: 'Reparación' },
                  { value: 'tun', label: 'Tuneo' },
                  { value: 'pin', label: 'Pintura' },
                ],
              },
              {
                id: 'zone',
                type: 'select',
                label: 'Zona',
                searchable: true,
                clearable: true,
                icon: 'pin',
                options: [
                  { value: 'norte', label: 'Norte' },
                  { value: 'sur', label: 'Sur' },
                  { value: 'este', label: 'Este' },
                ],
              },
              {
                id: 'at',
                type: 'time',
                label: 'Hora de entrega',
                clearable: true,
              },
              {
                id: 'span',
                type: 'date-range',
                label: 'Vigencia',
                clearable: true,
              },
              { id: 'tint', type: 'color', label: 'Color', default: '#2f7bff' },
              {
                id: 'fixed',
                type: 'text',
                label: 'Matrícula',
                default: 'ABC123',
                disabled: true,
              },
              { id: 'ok', type: 'checkbox', label: 'Acepto las condiciones' },
            ],
          })
        }
      >
        Todos los campos
      </Button>
      <Button
        size="sm"
        onClick={() =>
          emitPrimitive('input:open', {
            id: 'forzado',
            title: 'Elige un nombre',
            allowCancel: false,
            fields: [
              { id: 'name', type: 'text', label: 'Nombre', required: true },
            ],
          })
        }
      >
        Sin cancelar
      </Button>
      <Button
        size="sm"
        variant="ghost"
        onClick={() => emitPrimitive('input:close', undefined)}
      >
        Cerrar desde Lua
      </Button>
    </Group>
  )
}

export function AlertGroup() {
  return (
    <Group label="Alerta">
      <Button
        size="sm"
        onClick={() =>
          emitPrimitive('alert:open', {
            id: 'salir',
            title: 'Salir del servidor',
            content: 'Se guardará tu progreso antes de desconectarte.',
            confirmLabel: 'Salir',
          })
        }
      >
        Confirmar
      </Button>
      <Button
        size="sm"
        onClick={() =>
          emitPrimitive('alert:open', {
            id: 'borrar',
            title: 'Borrar personaje',
            content: 'Esta acción no se puede deshacer.',
            confirmLabel: 'Borrar',
            danger: true,
          })
        }
      >
        Destructiva
      </Button>
      <Button
        size="sm"
        onClick={() =>
          emitPrimitive('alert:open', {
            id: 'oferta',
            title: 'Oferta del concesionario',
            content: 'Aceptas el trato antes de que venza.',
            confirmLabel: 'Aceptar trato',
            timeout: 6000,
          })
        }
      >
        Con timeout (6 s)
      </Button>
      <Button
        size="sm"
        onClick={() =>
          emitPrimitive('alert:open', {
            id: 'aviso',
            title: 'Mantenimiento',
            content: 'El servidor se reinicia en 5 minutos.',
            cancel: false,
          })
        }
      >
        Solo aviso
      </Button>
    </Group>
  )
}

export function SkillCheckGroup() {
  return (
    <Group label="Skill check">
      <Button
        size="sm"
        onClick={() =>
          emitPrimitive('skillcheck:start', {
            id: 'facil',
            rounds: ['easy'],
          })
        }
      >
        Fácil
      </Button>
      <Button
        size="sm"
        onClick={() =>
          emitPrimitive('skillcheck:start', {
            id: 'triple',
            rounds: ['easy', 'medium', 'hard'],
            keys: ['e', 'f'],
          })
        }
      >
        3 rondas
      </Button>
      <Button
        size="sm"
        onClick={() =>
          emitPrimitive('skillcheck:start', {
            id: 'medida',
            rounds: [
              { areaSize: 100, speedMultiplier: 1 },
              'medium',
              { areaSize: 30, speedMultiplier: 2.5 },
            ],
          })
        }
      >
        A medida
      </Button>
      <Button
        size="sm"
        onClick={() => emitPrimitive('skillcheck:input', { key: 'e' })}
      >
        Enviar E desde Lua
      </Button>
      <Button
        size="sm"
        onClick={() => emitPrimitive('skillcheck:cancel', undefined)}
      >
        Cancelar desde Lua
      </Button>
    </Group>
  )
}

export function RadialGroup() {
  return (
    <Group label="Radial">
      <Button
        size="sm"
        onClick={() =>
          emitPrimitive('radial:open', {
            id: 'acciones',
            items: [
              { id: 'saludar', label: 'Saludar' },
              { id: 'auto', label: 'Vehículo', icon: 'car' },
              {
                id: 'luces',
                label: 'Luces (no cierra)',
                icon: 'lightbulb',
                keepOpen: true,
              },
              { id: 'sentarse', label: 'Sentarse', disabled: true },
              {
                id: 'gestos',
                label: 'Gestos',
                items: [
                  { id: 'ok', label: 'OK' },
                  { id: 'stop', label: 'Stop' },
                  { id: 'seguir', label: 'Seguir' },
                ],
              },
              { id: 'bailar', label: 'Bailar' },
              { id: 'llamar', label: 'Llamar' },
            ],
          })
        }
      >
        Abrir
      </Button>
      <Button
        size="sm"
        onClick={() => emitPrimitive('radial:close', undefined)}
      >
        Cerrar desde Lua
      </Button>
    </Group>
  )
}

export function ListMenuGroup() {
  const key = (k: ListMenuKey) => emitPrimitive('menu:key', { key: k })
  const keys: [ListMenuKey, string][] = [
    ['up', '↑'],
    ['down', '↓'],
    ['left', '←'],
    ['right', '→'],
    ['enter', 'Enter'],
    ['back', 'Atrás'],
  ]
  return (
    <Group label="Menú de lista">
      <Button
        size="sm"
        onClick={() =>
          emitPrimitive('menu:open', {
            id: 'tienda',
            title: 'Tienda del taller',
            items: [
              {
                id: 'color',
                label: 'Color',
                icon: 'car',
                values: [
                  'Rojo',
                  { label: 'Azul', description: 'Metalizado, +$200' },
                  'Verde',
                ],
              },
              {
                id: 'turbo',
                label: 'Turbo',
                description: 'Más potencia',
                icon: 'gauge',
                values: ['Nivel 1', 'Nivel 2', 'Nivel 3'],
                defaultIndex: 1,
              },
              { id: 'neon', label: 'Neón', icon: 'lightbulb', checked: false },
              { id: 'xenon', label: 'Xenón', checked: true },
              { id: 'motor', label: 'Motor', progress: 72, close: false },
              { id: 'frenos', label: 'Frenos', progress: 35, close: false },
              { id: 'comprar', label: 'Comprar', icon: 'banknote' },
              { id: 'extra1', label: 'Extra 1' },
              { id: 'extra2', label: 'Extra 2' },
              { id: 'extra3', label: 'Extra 3' },
            ],
          })
        }
      >
        Abrir
      </Button>
      <Button
        size="sm"
        onClick={() =>
          emitPrimitive('menu:open', {
            id: 'fijo',
            title: 'Sin cerrar',
            canClose: false,
            startIndex: 1,
            items: [
              { id: 'a', label: 'Opción A' },
              { id: 'b', label: 'Opción B', values: ['Uno', 'Dos'] },
            ],
          })
        }
      >
        Sin cerrar
      </Button>
      {keys.map(([k, label]) => (
        <Button key={k} size="sm" variant="ghost" onClick={() => key(k)}>
          {label}
        </Button>
      ))}
      <Button
        size="sm"
        variant="ghost"
        onClick={() => emitPrimitive('menu:close', undefined)}
      >
        Cerrar desde Lua
      </Button>
    </Group>
  )
}
