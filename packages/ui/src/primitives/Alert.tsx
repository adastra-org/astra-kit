import type { AlertData, AlertResult } from '@adastrarp/nui'
import { useEffect, useId, useRef } from 'react'
import { Button } from '../Button'
import { Dialog } from './Dialog'
import { timeoutMs, useLatest } from './shared'

export interface AlertProps {
  data: AlertData
  onResult: (result: AlertResult) => void
}

/**
 * Confirmación modal (`role="alertdialog"`). Escape = cancelar. En acciones destructivas (`danger`) el foco arranca en
 * "Cancelar" para que un Enter distraído no borre nada. Con `cancel: false` es un aviso de un solo botón. Con `timeout`
 * se cierra sola a esos ms con `'timeout'`; el tiempo que queda se ve como una barra fina que se vacía (animación de
 * compositor, sin rAF propio) y se anuncia en texto para lectores.
 */
export function Alert({ data, onResult }: AlertProps) {
  const titleId = useId()
  const bodyId = useId()
  const hasCancel = data.cancel !== false
  const cancelFirst = hasCancel && data.danger === true
  const timeout = timeoutMs(data.timeout)
  const bar = useRef<HTMLDivElement>(null)
  const result = useLatest(onResult)

  useEffect(() => {
    if (timeout === null) return
    // `animate` puede faltar (entornos sin Web Animations): la barra es informativa, el cierre no depende de ella.
    const anim = bar.current?.animate?.(
      [{ transform: 'scaleX(1)' }, { transform: 'scaleX(0)' }],
      { duration: timeout, easing: 'linear', fill: 'forwards' },
    )
    // Cancelarla (al responder o desmontar) rechaza `finished`: se marca como atendido para que no sea un rechazo suelto.
    anim?.finished?.catch(() => {})
    const timer = setTimeout(() => result.current?.('timeout'), timeout)
    return () => {
      clearTimeout(timer)
      anim?.cancel()
    }
  }, [timeout, result])

  return (
    <Dialog
      role="alertdialog"
      labelledBy={titleId}
      describedBy={data.content ? bodyId : undefined}
      onEscape={() => onResult('cancel')}
      className="w-[24rem]"
    >
      <h2 id={titleId} className="text-h4">
        {data.title}
      </h2>
      {data.content && (
        <p id={bodyId} className="text-body text-ink-muted">
          {data.content}
        </p>
      )}
      {timeout !== null && (
        <>
          <p className="sr-only">
            Se cierra sola en {Math.ceil(timeout / 1000)} segundos.
          </p>
          <div
            aria-hidden
            data-adastra="AlertTimer"
            className="h-1 overflow-hidden rounded-full bg-surface-overlay"
          >
            <div
              ref={bar}
              className="h-full origin-left rounded-full bg-accent-fill"
            />
          </div>
        </>
      )}
      <div className="flex justify-end gap-2">
        {hasCancel && (
          <Button
            data-autofocus={cancelFirst ? '' : undefined}
            onClick={() => onResult('cancel')}
          >
            {data.cancelLabel ?? 'Cancelar'}
          </Button>
        )}
        <Button
          variant={data.danger ? 'danger' : 'primary'}
          data-autofocus={cancelFirst ? undefined : ''}
          onClick={() => onResult('confirm')}
        >
          {data.confirmLabel ?? 'Aceptar'}
        </Button>
      </div>
    </Dialog>
  )
}
