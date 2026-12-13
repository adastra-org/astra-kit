# @adastrarp/nui

Bridge tipado React <-> Lua para NUI de FiveM. Sin dependencias; peer `react` ^19. Publica source (`.ts`).

```bash
bun add @adastrarp/nui
```

## API

```ts
fetchNui<T>(event: string, data?: unknown): Promise<T>   // POST https://<resource>/<event>, JSON; resuelve lo que Lua pasó a cb()
useNuiEvent<T>(action: string, handler: (data: T) => void) // escucha window 'message' con { action, data }
useNuiVisibility(opts?): { visible, show, hide, close }    // show/hide desde Lua; Escape -> hide + fetchNui('close')
isEnvBrowser(): boolean                                    // true fuera del juego (no existe window.invokeNative)
getParentResourceName(): string                            // GetParentResourceName() o 'nui-frame-app'
```

Navegador sin juego:

```ts
mockNui('close', {}) // fetchNui('close') resuelve el mock en vez de hacer fetch
mockNui('buy', (d: { id: number }) => ({ ok: true }))
debugData([{ action: 'show' }], 500) // despacha { action, data } como si fuera Lua; no hace nada en el juego
emitNui('inventory', { items: [] }) // idem, inmediato
```

`mockNui` y `debugData` solo actúan si `isEnvBrowser()`; dentro del juego se ignoran. Sin mock, `fetchNui` resuelve `undefined`.

Si Lua responde con un status no-2xx, `fetchNui` lanza `NuiError` (`.event`, `.status`).

### Blur del mundo

`backdrop-filter` no puede difuminar el juego (no está en el DOM). El blur del mundo lo hace el motor desde Lua:

```ts
useScreenBlur(visible, 250) // in al activarse, out al desactivarse/desmontar; nada en loop
requestScreenBlur(true, 250) // imperativo; llama al callback 'adastra:screenblur'
```

Natives (firma verificada en los natives de GTA, `GRAPHICS`): `BOOL TRIGGER_SCREENBLUR_FADE_IN(float transitionTime)` y
`BOOL TRIGGER_SCREENBLUR_FADE_OUT(float transitionTime)`; el tiempo es en milisegundos. Úsalo en menús modales, no en HUD.

## Primitivas: contrato de mensajes

Contrato tipado de las primitivas de UI (notificación, progreso, text UI, menú de contexto, input, alerta, skill check, radial y
menú de lista), sin depender de ox_lib ni de ningún framework. Los componentes viven en
[`@adastrarp/ui`](../ui/README.md#primitivas-de-ui). Un script Lua (o TS) que mande estos mensajes las usa; un adaptador puede
respaldar con ellas la API de ox_lib completa (ver [Paridad con ox_lib](#paridad-con-ox_lib)).

```ts
emitPrimitive('notify:show', { type: 'success', title: 'Banco', description: 'Depósito acreditado' }) // Lua -> UI, tipado
usePrimitiveEvent('notify:show', (d) => ...)                                                           // useNuiEvent tipado
callbackPrimitive('alert:result', { id: 'borrar', result: 'confirm' })                                // UI -> Lua (fetchNui)
```

`NuiPrimitiveActions` (Lua -> UI, `{ action, data }`) y `NuiPrimitiveCallbacks` (UI -> Lua, `RegisterNUICallback`) son los
mapas de tipos; `normalizeNotify` / `normalizeProgress` / `normalizeSkillCheck` aplican defaults y sanean lo que llega de Lua.
Todo campo nuevo es opcional: un mensaje de una versión anterior sigue valiendo.

```lua
SendNUIMessage({ action = 'notify:show', data = { type = 'success', title = 'Banco', description = 'Depósito acreditado' } })
```

### Lua -> UI

| Action              | Data                                                                                                                    |
| ------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| `notify:show`       | `{ id?, type? = 'info', title?, description, duration? = 4000, icon? }` (`duration = 0`: fija)                          |
| `notify:dismiss`    | `{ id }`                                                                                                                |
| `progress:start`    | `{ id, kind? = 'bar' \| 'circle', label?, duration, canCancel?, cancelKey? = 'x' }`                                     |
| `progress:cancel`   | `{ id? }` (sin `id`: la activa)                                                                                         |
| `textui:show`       | `{ key?, text, icon?, tone? }` (una sola a la vez; otro `show` reemplaza)                                               |
| `textui:hide`       | sin datos                                                                                                               |
| `context:open`      | `{ id, title, items: ContextItem[], canClose? = true }`                                                                 |
| `context:close`     | sin datos                                                                                                               |
| `input:open`        | `{ id, title, fields: InputField[], confirmLabel?, cancelLabel?, allowCancel? = true }`                                 |
| `input:close`       | sin datos                                                                                                               |
| `alert:open`        | `{ id, title, content?, confirmLabel?, cancelLabel?, cancel? = true, danger?, timeout? }`                               |
| `alert:close`       | sin datos                                                                                                               |
| `skillcheck:start`  | `{ id, rounds? = ['easy'], keys? = ['e'] }` (`rounds`: `'easy' \| 'medium' \| 'hard' \| { areaSize, speedMultiplier }`) |
| `skillcheck:input`  | `{ key }` (tecla reenviada por Lua)                                                                                     |
| `skillcheck:cancel` | sin datos (falla la prueba)                                                                                             |
| `radial:open`       | `{ id, items: RadialItem[] }`                                                                                           |
| `radial:close`      | sin datos                                                                                                               |
| `menu:open`         | `{ id, title, items: ListMenuItem[], startIndex? = 0, canClose? = true }`                                               |
| `menu:close`        | sin datos                                                                                                               |
| `menu:key`          | `{ key: 'up' \| 'down' \| 'left' \| 'right' \| 'enter' \| 'back' }` (tecla reenviada por Lua)                           |

Ítems y campos (todo lo que no está marcado es opcional):

| Tipo           | Campos                                                                                                                                                                                                                             |
| -------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `ContextItem`  | `id`, `label`, `description`, `icon`, `disabled`, `tone` (`accent` \| `warning` \| `danger`), `metadata[]` (`{ label, value, icon? }`), `progress` (0 a 100: barra fina), `readOnly` (fila informativa), `items` (submenú anidado) |
| `RadialItem`   | `id`, `label`, `icon`, `disabled`, `keepOpen` (elegirlo avisa pero no cierra), `items` (submenú anidado)                                                                                                                           |
| `ListMenuItem` | `id`, `label`, `description`, `icon`, `values[]` (`string` o `{ label, description? }`), `defaultIndex`, `checked` (presente = casilla), `progress` (0 a 100), `close` (default `true`)                                            |

`InputField` (`id`, `type`, `label` son obligatorios):

| Campo                            | Aplica a                                                               | Notas                                                                                                               |
| -------------------------------- | ---------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| `type`                           | todos                                                                  | `text`, `textarea`, `number`, `slider`, `select`, `multi-select`, `checkbox`, `date`, `date-range`, `time`, `color` |
| `description`, `required`        | todos                                                                  | Un opcional vacío es válido y se marca "(opcional)".                                                                |
| `placeholder`                    | texto, número, select, fecha, hora, color                              |                                                                                                                     |
| `default`                        | todos                                                                  | Ver tabla de valores.                                                                                               |
| `options[]` (`{ value, label }`) | `select`, `multi-select`                                               |                                                                                                                     |
| `min`, `max`, `step`             | `number`, `slider`                                                     | `slider`: 0 / 100 / 1 por defecto.                                                                                  |
| `password`                       | `text`                                                                 | Oculta lo que se escribe.                                                                                           |
| `minLength`, `maxLength`         | `text`, `textarea`                                                     | `maxLength` corta la escritura; `textarea` muestra un contador.                                                     |
| `rows`                           | `textarea`                                                             | Líneas visibles. Default 3.                                                                                         |
| `icon`                           | `text`, `textarea`, `number`, `select`, `multi-select`, `date`, `time` | Clave del mapa `icons` del host, a la izquierda. `color` usa su muestra.                                            |
| `searchable`                     | `select`, `multi-select`                                               | Caja de filtro dentro de la lista (sin distinguir mayúsculas ni tildes).                                            |
| `clearable`                      | todos menos `checkbox`, `slider` y `number`                            | Botón "Vaciar".                                                                                                     |
| `maxSelected`                    | `multi-select`                                                         | Al llegar al tope las demás opciones quedan `aria-disabled`.                                                        |
| `disabled`                       | todos                                                                  | Se ve y se envía con su `default`; no se valida ni se edita.                                                        |

Valor de cada tipo (`default` entra con el mismo formato; sale en `input:result`):

| `type`             | Valor                                                                                  |
| ------------------ | -------------------------------------------------------------------------------------- |
| `text`, `textarea` | `string`                                                                               |
| `number`, `slider` | `number` (`number`: `null` si queda vacío)                                             |
| `select`           | `string` (el `value` de la opción) o `null`                                            |
| `multi-select`     | `string[]` de `value`, en el orden de `options`; vacío: `[]`                           |
| `checkbox`         | `boolean`                                                                              |
| `date`             | `YYYY-MM-DD` o `null` (se escribe y se ve `dd/mm/aaaa`)                                |
| `date-range`       | `[desde, hasta]` en `YYYY-MM-DD` o `null`; las dos fechas, reales y `hasta` >= `desde` |
| `time`             | `HH:mm` (24 h) o `null`                                                                |
| `color`            | `#rrggbb` en minúscula o `null`                                                        |

`input:result` devuelve `values` por `id` de campo, o `null` si se canceló (botón o Escape; con `allowCancel: false` no se
cancela).

### UI -> Lua

| Callback            | Data                                                                                                                                   |
| ------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| `progress:end`      | `{ id, status: 'completed' \| 'cancelled' }`. Una barra nueva cancela la anterior (Lua recibe `cancelled` con el id viejo).            |
| `context:select`    | `{ id, path }` (ids de la raíz al ítem)                                                                                                |
| `context:close`     | `{ id }`                                                                                                                               |
| `input:result`      | `{ id, values \| null }`                                                                                                               |
| `alert:result`      | `{ id, result: 'confirm' \| 'cancel' \| 'timeout' }` (`timeout`: venció `timeout` sin respuesta)                                       |
| `skillcheck:result` | `{ id, success }` (una sola vez: `false` al primer fallo, tiempo agotado, Escape o cancelación)                                        |
| `radial:select`     | `{ id, path }` (ids de la raíz al ítem). Con `keepOpen` el radial sigue abierto y puede llegar varias veces.                           |
| `radial:close`      | `{ id }`                                                                                                                               |
| `menu:select`       | `{ id, index, itemId, valueIndex?, checked? }`: Enter o click en un ítem que no es casilla. `index` y `valueIndex` son 0-based.        |
| `menu:change`       | Mismo cuerpo más `cause: 'move' \| 'value' \| 'check'` (se movió la selección, se recorrió un valor con ← → o se alternó una casilla). |
| `menu:close`        | `{ id, reason: 'escape' \| 'back' \| 'select' }`. `select` llega después de `menu:select` si el ítem cierra.                           |

Responde siempre `cb({})`. Los callbacks `context:close`, `radial:close` y `menu:close` solo suenan por una acción del jugador: un `*:close`
mandado por Lua no vuelve como callback.

**Menú de lista.** Panel pegado al borde izquierdo, centrado en vertical (`z-40`, debajo de los diálogos). No es modal: sin scrim,
sin blur del mundo, sin foco atrapado y el jugador sigue controlando el juego; por eso las teclas se reenvían con `menu:key`
(igual que `skillcheck:input`) y, si la NUI tiene el teclado, las flechas, Enter, Backspace y Escape también valen. Máximo ~8
filas visibles (después, scroll con la selección siempre a la vista). `menu:change` trae `cause`: `move` (la selección se movió), `value` (se recorrió un valor con ← →) o `check` (se alternó una
casilla); `menu:select` no la lleva. Una casilla no manda `menu:select`. Un `menu:open` con el mismo `id` mientras está abierto lo reinicia; con otro `id` lo
reemplaza sin avisar el cierre del anterior.

**Foco y teclado.** `SetNuiFocus` es del lado Lua. La barra, el skill check y el menú de lista leen el teclado de la página: si la
NUI no tiene foco, Lua reenvía la tecla con `progress:cancel` / `skillcheck:input` / `menu:key`.

## Paridad con ox_lib

Un adaptador Lua que exponga la API de ox_lib (`lib.notify`, `lib.progressBar`, `lib.registerContext`, `lib.inputDialog`,
`lib.registerMenu`...) sobre este contrato necesita tres cosas que ox_lib no tiene o que el contrato modela distinto:

- **Ids de correlación.** ox_lib no usa `id` en sus mensajes (una promesa singleton por función). El adaptador genera un `id`
  por llamada (un contador sirve) y lo usa para responder la promesa correcta con `input:result`, `alert:result`, etc.
- **Context anidado.** ox_lib enlaza menús registrados con `menu = '<id>'`; nuestro `context:open` lleva los submenús anidados
  en `items`. El adaptador aplana: al abrir resuelve cada `menu` contra los menús registrados y los anida (con guarda contra
  ciclos). `context:select` devuelve el `path` de ids; el adaptador lo mapea a la opción (`onSelect`, `event`, `serverEvent`,
  `args`) y `onBack` / `onExit` quedan del lado Lua.
- **Índices.** ox_lib es 1-based hacia Lua y 0-based hacia la UI; este contrato es 0-based en ambos lados. El adaptador suma 1
  al volver a Lua.

Lo que ox_lib decide con `position`, `iconColor`, `style`, `iconAnimation`, `alignIcon`, `size`, `centered`, `overflow`,
`colorScheme` e `image` **se ignora por diseño**: dónde va cada pieza y de qué color es lo decide el design system, no el script
que la llama. Así una skin no se rompe porque un recurso pida `top-left` o `#ff0000`. El adaptador acepta el campo y lo descarta.

### Notificación (`lib.notify`)

| ox_lib                                                 | Acá                                                                      |
| ------------------------------------------------------ | ------------------------------------------------------------------------ |
| `id`, `title`, `description`                           | `id`, `title`, `description`                                             |
| `type` (`inform` \| `error` \| `success` \| `warning`) | `type` (`info` \| `error` \| `success` \| `warning`); `inform` -> `info` |
| `duration`                                             | `duration`                                                               |
| `icon` (nombre o `{ prefijo, nombre }`)                | `icon` (clave del mapa `icons`; el adaptador manda el nombre)            |
| `position`                                             | ignorado por diseño: la pila va arriba a la derecha                      |
| `iconColor`, `style`, `iconAnimation`, `alignIcon`     | ignorado por diseño: el color lo da el `type`, el estilo es el del DS    |
| `showDuration`                                         | ignorado: el toast no dibuja barra de tiempo                             |
| `sound`                                                | se queda en Lua (el adaptador reproduce el sonido)                       |

### Progreso (`lib.progressBar` / `lib.progressCircle`)

| ox_lib                                                                                                    | Acá                                                                                                  |
| --------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| `label`, `duration`                                                                                       | `label`, `duration`                                                                                  |
| `canCancel`                                                                                               | `canCancel` (`cancelKey` default `x`, la tecla de ox_lib)                                            |
| barra / círculo                                                                                           | `kind: 'bar' \| 'circle'`                                                                            |
| `position`                                                                                                | ignorado por diseño                                                                                  |
| `useWhileDead`, `allowRagdoll`, `allowCuffed`, `allowFalling`, `allowSwimming`, `disable`, `anim`, `prop` | se quedan en Lua: el adaptador los aplica y llama `progress:cancel` si el jugador queda interrumpido |

### Text UI (`lib.showTextUI`)

| ox_lib                                        | Acá                                                          |
| --------------------------------------------- | ------------------------------------------------------------ |
| `text`                                        | `text` (texto plano: el markdown de ox_lib no se interpreta) |
| `icon`                                        | `icon` (clave del mapa `icons`; se ve cuando no hay `key`)   |
| `position`, `iconColor`, `style`, `alignIcon` | ignorado por diseño                                          |
| (no existe)                                   | `key` y `tone`: propios de este contrato                     |

### Menú de contexto (`lib.registerContext` / `lib.showContext`)

| ox_lib                                     | Acá                                                                       |
| ------------------------------------------ | ------------------------------------------------------------------------- |
| `title`                                    | `title`                                                                   |
| `canClose`                                 | `canClose`                                                                |
| `options[].title`                          | `items[].label`                                                           |
| `description`, `icon`, `disabled`          | `description`, `icon`, `disabled`                                         |
| `progress`                                 | `progress`                                                                |
| `readOnly`                                 | `readOnly`                                                                |
| `metadata` (string, tabla o lista)         | `metadata[]` (`{ label, value }`); el adaptador normaliza las tres formas |
| `menu`                                     | `items` anidados (el adaptador aplana, ver arriba)                        |
| `onSelect`, `event`, `serverEvent`, `args` | se quedan en Lua, indexados por el `path` de `context:select`             |
| `onBack`, `onExit`                         | se quedan en Lua (`context:close` avisa la salida)                        |
| `arrow`                                    | ignorado: el chevron aparece solo cuando hay `items`                      |
| `iconColor`, `image`                       | ignorado por diseño                                                       |
| (no existe)                                | `tone`: peso de la acción                                                 |

### Input (`lib.inputDialog`)

ox_lib recibe `rows` en un array y devuelve los valores en el mismo orden; acá cada `field` lleva su `id` y `input:result`
devuelve un mapa. El adaptador usa el índice (o un nombre) como `id` y reordena al volver.

| ox_lib                                                                                                      | Acá                                                                                              |
| ----------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| `heading`                                                                                                   | `title`                                                                                          |
| `options.allowCancel`                                                                                       | `allowCancel`                                                                                    |
| `options.size`                                                                                              | ignorado por diseño                                                                              |
| `type = 'input'`                                                                                            | `type = 'text'`                                                                                  |
| `number`, `checkbox`, `select`, `slider`, `multi-select`, `date`, `date-range`, `time`, `textarea`, `color` | el mismo `type`                                                                                  |
| `label`, `description`, `placeholder`                                                                       | `label`, `description`, `placeholder`                                                            |
| `required`, `disabled`                                                                                      | `required`, `disabled`                                                                           |
| `default`, `checked`                                                                                        | `default` (`checked` -> `default: true`; `options[].default` -> `default` del campo)             |
| `options[]` (`{ value, label }`)                                                                            | `options[]`                                                                                      |
| `min`, `max`, `step`                                                                                        | `min`, `max`, `step`                                                                             |
| `password`, `icon`                                                                                          | `password`, `icon` (el adaptador manda el nombre)                                                |
| `clearable`, `searchable`                                                                                   | `clearable`, `searchable`                                                                        |
| `maxSelectedValues`                                                                                         | `maxSelected`                                                                                    |
| `minLength`, `maxLength`                                                                                    | `minLength`, `maxLength`                                                                         |
| `autosize`                                                                                                  | ignorado: `rows` fija el alto (el textarea no crece)                                             |
| `iconColor`                                                                                                 | ignorado por diseño                                                                              |
| `format`                                                                                                    | ignorado: fechas `dd/mm/aaaa`, hora `HH:mm` de 24 h y color `#rrggbb`                            |
| `returnString` (fechas)                                                                                     | ignorado: siempre `YYYY-MM-DD`; el adaptador convierte a timestamp si el recurso no pidió string |

### Alerta (`lib.alertDialog`)

| ox_lib                            | Acá                                                                                                                      |
| --------------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| `header`                          | `title`                                                                                                                  |
| `content`                         | `content`                                                                                                                |
| `cancel`                          | `cancel`                                                                                                                 |
| `labels.confirm`, `labels.cancel` | `confirmLabel`, `cancelLabel`                                                                                            |
| segundo argumento `timeout`       | `timeout` (ms). Al vencer, `alert:result` con `result: 'timeout'`; ox_lib rechaza la promesa, el adaptador hace lo mismo |
| `centered`, `size`, `overflow`    | ignorado por diseño                                                                                                      |
| (no existe)                       | `danger`: confirmar en rojo y foco inicial en "Cancelar"                                                                 |

### Skill check (`lib.skillCheck`)

| ox_lib                                                                         | Acá                                                                                       |
| ------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------- |
| `difficulty` (`'easy' \| 'medium' \| 'hard' \| { areaSize, speedMultiplier }`) | `rounds[]` (la misma forma, una entrada por ronda); un valor suelto es `rounds = [valor]` |
| `inputs`                                                                       | `keys`                                                                                    |
| resultado `boolean`                                                            | `skillcheck:result.success`                                                               |

Presets (zona / vuelta): ox_lib `easy` 50° / 2000 ms, `medium` 40° / 1333 ms, `hard` 25° / 1143 ms; acá 64° / 2200 ms,
44° / 1700 ms y 28° / 1300 ms, algo más generosos para un anillo más chico. Una ronda `{ areaSize, speedMultiplier }` usa la
zona en grados (acotada a 10 a 120°) y una vuelta de `2200 / speedMultiplier` ms (multiplicador acotado a ×0,25 a ×4).

### Radial (`lib.registerRadial` / `lib.addRadialItem`)

| ox_lib                              | Acá                                                                           |
| ----------------------------------- | ----------------------------------------------------------------------------- |
| `items[].label`, `icon`             | `items[].label`, `icon`                                                       |
| `menu` (submenú por id registrado)  | `items` anidados (el adaptador aplana, como en el contexto)                   |
| `keepOpen`                          | `keepOpen`                                                                    |
| `onSelect`                          | se queda en Lua, indexado por el `path` de `radial:select`                    |
| `iconWidth`, `iconHeight`           | ignorado por diseño                                                           |
| `radialBack`, `radialTransition`    | internos de ox_lib: acá volver y el cambio de nivel los resuelve la propia UI |
| `openRadialMenu` con `data = false` | `radial:close`                                                                |
| `id` global de ítem                 | lo genera el adaptador para cada ítem                                         |

### Menú de lista (`lib.registerMenu` / `lib.showMenu`)

| ox_lib                                                   | Acá                                                                                           |
| -------------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| `title`                                                  | `title`                                                                                       |
| `canClose`                                               | `canClose`                                                                                    |
| `startIndex` (1-based en `showMenu`)                     | `startIndex` (0-based)                                                                        |
| `options[].label`, `description`, `icon`                 | `items[].label`, `description`, `icon`                                                        |
| `progress`, `values`, `defaultIndex`, `checked`, `close` | las mismas                                                                                    |
| `values[]` (`string` o `{ label, description }`)         | `values[]`                                                                                    |
| `args`                                                   | se queda en Lua, indexado por `itemId`                                                        |
| `position`                                               | ignorado por diseño: el panel va siempre al borde izquierdo, centrado en vertical             |
| `colorScheme`, `iconColor`                               | ignorado por diseño                                                                           |
| `disableInput`                                           | se queda en Lua (deshabilitar controles del juego)                                            |
| `cb(selected, scroll, args, checked)`                    | `menu:select` (los índices vuelven +1)                                                        |
| `onSelected`                                             | `menu:change` con `cause: 'move'`                                                             |
| `onSideScroll`                                           | `menu:change` con `cause: 'value'`                                                            |
| `onCheck`                                                | `menu:change` con `cause: 'check'`                                                            |
| `onClose('Escape' \| 'Backspace' \| nil)`                | `menu:close` con `reason`: `escape` -> `'Escape'`, `back` -> `'Backspace'`, `select` -> `nil` |

### Fuera del contrato

`lib.setClipboard`, `setLocale`, `getConfig` y los modos de foco (`lib.setNuiFocus`, `resetNuiFocus`, `SetNuiFocusKeepInput`) son
del lado Lua o de la app: la UI no los modela. El foco de cada primitiva lo fija el adaptador (los diálogos y el contexto con
cursor y sin teclado de juego; la barra, el skill check y el menú de lista con el teclado del juego y las teclas reenviadas).

## Lado Lua mínimo

`fxmanifest.lua`:

```lua
fx_version 'cerulean'
game 'gta5'

ui_page 'web/dist/index.html'
files { 'web/dist/**' }
client_script 'client.lua'
```

`client.lua`:

```lua
local open = false

local function setOpen(state)
  open = state
  SetNuiFocus(state, state)                                  -- foco de mouse y teclado en la NUI
  SendNUIMessage({ action = state and 'show' or 'hide' })    -- lo recibe useNuiVisibility
end

-- fetchNui('close'): Escape o el botón de cerrar de la UI
RegisterNUICallback('close', function(_, cb)
  setOpen(false)
  cb({ ok = true })                                          -- siempre responder: si no, el fetch queda colgado
end)

-- requestScreenBlur / useScreenBlur
RegisterNUICallback('adastra:screenblur', function(data, cb)
  local ms = (data.ms or 250) + 0.0                          -- float
  if data.enabled then TriggerScreenblurFadeIn(ms) else TriggerScreenblurFadeOut(ms) end
  cb({ ok = true })
end)

-- no dejar el blur ni el foco colgados si el resource se reinicia con la UI abierta
AddEventHandler('onResourceStop', function(resource)
  if resource ~= GetCurrentResourceName() then return end
  TriggerScreenblurFadeOut(0.0)
  SetNuiFocus(false, false)
end)

RegisterCommand('astra_ui', function() setOpen(not open) end, false)
```

Para mandar datos a la UI: `SendNUIMessage({ action = 'inventory', data = { items = items } })` y en React
`useNuiEvent<{ items: Item[] }>('inventory', (d) => setItems(d.items))`.
