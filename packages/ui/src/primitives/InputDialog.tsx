import type { InputDialogData, InputValue } from '@adastrarp/nui'
import { useId, useRef, useState, type FormEvent } from 'react'
import { Button } from '../Button'
import { Dialog } from './Dialog'
import { initial, toValue, validate, type Raw } from './fieldLogic'
import {
  CheckboxField,
  ColorField,
  DateField,
  DateRangeField,
  MultiSelectField,
  NumberField,
  SelectField,
  SliderField,
  TextareaField,
  TextField,
  TimeField,
  type ControlProps,
} from './fields'
import type { IconMap } from './shared'

export interface InputDialogProps {
  data: InputDialogData
  /** `values` por `id` de campo, o `null` si se canceló (botón o Escape). Con `allowCancel: false` nunca es `null`. */
  onResult: (values: Record<string, InputValue> | null) => void
  /** Íconos por clave para `field.icon`. */
  icons?: IconMap
}

/**
 * Diálogo de formulario: text, textarea, number, slider, select, multi-select, checkbox, date, date-range, time y color.
 * Valida al enviar (`required`, `min` / `max`, `minLength` / `maxLength`, `maxSelected`, orden del rango) y deja el foco
 * en el primer campo con error. Escape o "Cancelar" devuelven `null`; con `allowCancel: false` no hay cancelar y Escape
 * no cierra.
 */
export function InputDialog({ data, onResult, icons }: InputDialogProps) {
  const titleId = useId()
  const formId = useId()
  const form = useRef<HTMLFormElement>(null)
  const allowCancel = data.allowCancel !== false
  const [raw, setRaw] = useState<Record<string, Raw>>(() =>
    Object.fromEntries(data.fields.map((f) => [f.id, initial(f)])),
  )
  const [errors, setErrors] = useState<Record<string, string>>({})

  const set = (id: string, v: Raw) => {
    setRaw((r) => ({ ...r, [id]: v }))
    setErrors((e) => {
      if (!(id in e)) return e
      const { [id]: _drop, ...rest } = e
      return rest
    })
  }

  const submit = (e: FormEvent) => {
    e.preventDefault()
    const found: Record<string, string> = {}
    for (const f of data.fields) {
      const msg = validate(f, raw[f.id] ?? '')
      if (msg) found[f.id] = msg
    }
    if (Object.keys(found).length > 0) {
      setErrors(found)
      const first = data.fields.find((f) => found[f.id])
      // `name` (inputs y botones) o `data-field` (el slider, que no es un control nativo).
      const controls = form.current?.querySelectorAll<HTMLElement>(
        '[name], [data-field]',
      )
      ;[...(controls ?? [])]
        .find(
          (el) =>
            (el.getAttribute('name') ?? el.getAttribute('data-field')) ===
            first!.id,
        )
        ?.focus()
      return
    }
    onResult(
      Object.fromEntries(
        data.fields.map((f) => [f.id, toValue(f, raw[f.id] ?? '')]),
      ),
    )
  }

  return (
    <Dialog
      labelledBy={titleId}
      onEscape={() => {
        if (allowCancel) onResult(null)
      }}
    >
      <h2 id={titleId} className="text-h4">
        {data.title}
      </h2>
      <form
        id={formId}
        ref={form}
        noValidate
        onSubmit={submit}
        className="flex flex-col gap-4"
      >
        {data.fields.map((f) => (
          <FieldControl
            key={f.id}
            field={f}
            value={raw[f.id] ?? ''}
            error={errors[f.id]}
            icons={icons}
            onChange={(v) => set(f.id, v)}
          />
        ))}
        <div className="flex justify-end gap-2 pt-2">
          {allowCancel && (
            <Button onClick={() => onResult(null)}>
              {data.cancelLabel ?? 'Cancelar'}
            </Button>
          )}
          <Button type="submit" variant="primary">
            {data.confirmLabel ?? 'Aceptar'}
          </Button>
        </div>
      </form>
    </Dialog>
  )
}

function FieldControl(props: ControlProps) {
  switch (props.field.type) {
    case 'select':
      return <SelectField {...props} />
    case 'multi-select':
      return <MultiSelectField {...props} />
    case 'checkbox':
      return <CheckboxField {...props} />
    case 'number':
      return <NumberField {...props} />
    case 'slider':
      return <SliderField {...props} />
    case 'date':
      return <DateField {...props} />
    case 'date-range':
      return <DateRangeField {...props} />
    case 'time':
      return <TimeField {...props} />
    case 'color':
      return <ColorField {...props} />
    case 'textarea':
      return <TextareaField {...props} />
    default:
      return <TextField {...props} />
  }
}
