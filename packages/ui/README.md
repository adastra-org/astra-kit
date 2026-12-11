# @adastrarp/ui

Componentes y primitivas de UI para las NUI de Ad Astra, sobre los roles de `@adastrarp/tokens`. Peers: `react` ^19, `motion`,
`tailwindcss` ^4, `lucide-react`, `@adastrarp/tokens`, `@adastrarp/goo`, `@adastrarp/nui`. Publica source (`.tsx`).

```css
@import 'tailwindcss';
@import '@adastrarp/tokens/theme.css';
@import '@adastrarp/ui/styles.css'; /* @source de los componentes: node_modules no se escanea solo */
```

## API

```tsx
<Glass mode="fake" | "backdrop" refraction={true | 0–40} solid className style />  // skin translúcida, OPT-IN
<Surface level="base" | "raised" | "overlay" | "sunken" elevated />                  // sólido, la skin por defecto
<Panel title actions glass={false | 'fake' | 'backdrop'} refraction level />          // encabezado + skin; region etiquetada
<Reveal open className />                      // entra/sale al cambiar `open` (motion, 180 ms); reduced motion -> opacidad
<Button variant="primary" | "secondary" | "ghost" | "danger" size="sm" | "md" />
<IconButton label icon variant size />         // label obligatorio = aria-label + tooltip
<Chip selected />                              // aria-pressed, o aria-selected con role="tab"
<Kbd keys="Ctrl+K" />                          // teclas; texto plano para lectores
<Field label hint error {...inputProps} />     // label obligatorio, aria-invalid y aria-describedby
```

## Glass

- `fake` (default): sin blur; tinte alto + brillo interno + borde en gradiente + ruido. Es lo que funciona sobre el juego.
- `backdrop`: `backdrop-filter` real; solo tiene sentido con DOM detrás (teléfono con wallpaper). `refraction` suma un
  `feDisplacementMap` SVG (Chromium). TypeScript no deja pasar `refraction` en modo `fake`.
- Sólido bajo `prefers-reduced-transparency`, `forced-colors`, la prop `solid` o `data-glass="solid"` en `<html>`.
- Texto sobre glass: solo `ink` e `ink-muted` (AA medido en el peor caso). Detalle: [DESIGN.md](../../DESIGN.md).

Para el blur del mundo en menús modales: `useScreenBlur` de `@adastrarp/nui` (lo hace Lua).

## Primitivas de UI

Reemplazan lo que hoy da ox_lib, sin atarse a ox_lib ni a un framework: cada una es un componente + un mensaje tipado en
[`@adastrarp/nui`](../nui/README.md#primitivas-contrato-de-mensajes). `<NuiPrimitives />` las conecta todas a la vez (se monta
una vez en la raíz); también se pueden usar sueltas.

```tsx
import { NuiPrimitives } from '@adastrarp/ui'

;<NuiPrimitives icons={{ car: <Car size={20} /> }} /> // Lua manda { action, data }; ver el contrato
```

`?page=nui` del lab (`bun run lab`) dispara cada una con el mismo mensaje que mandaría Lua. Los campos de cada mensaje y su
equivalencia con ox_lib están en el [contrato](../nui/README.md#primitivas-contrato-de-mensajes).

| Primitiva     | Componente / hook                                   | Mensaje                                 |
| ------------- | --------------------------------------------------- | --------------------------------------- |
| Notificación  | `<Notifications items />`, `useNotifications()`     | `notify:show`, `notify:dismiss`         |
| Progreso      | `<Progress data onEnd />`                           | `progress:start`, `progress:cancel`     |
| Text UI       | `<TextUi data />`                                   | `textui:show`, `textui:hide`            |
| Menú          | `<ContextMenu data onSelect onClose />`             | `context:open`, `context:close`         |
| Input         | `<InputDialog data onResult />`                     | `input:open`, `input:close`             |
| Alerta        | `<Alert data onResult />`                           | `alert:open`, `alert:close`             |
| Skill check   | `<SkillCheck data onResult />`                      | `skillcheck:start`, `:input`, `:cancel` |
| Radial        | `<Radial data onSelect onClose icons />`            | `radial:open`, `radial:close`           |
| Menú de lista | `<ListMenu data onSelect onChange onClose icons />` | `menu:open`, `menu:close`, `menu:key`   |

### Notificación

Toast pill: success / info / warning / error, siempre con ícono (y el tipo en texto para lectores), título opcional, apilado.
Nace del borde derecho como goo (`gentle`, con arco) y se pega a las vecinas cuando la pila se reacomoda. No toma foco ni
mouse (`pointer-events-none`); `aria-live="polite"`, y los errores son `role="alert"`. `duration` en ms (default 4000,
`0` = no se cierra sola); repetir el `id` reemplaza la notificación. `icon` (clave del mapa `icons`) reemplaza el ícono del tipo
y deja el color del tipo. Reduced motion: las pills saltan a su caja final.

### Progreso

`<Progress data onEnd />` (o `ProgressBar` / `ProgressCircle`). Barra pill con etiqueta y porcentaje tabular, o círculo con
anillo. Dura `duration` ms y llama `onEnd('completed')` una sola vez; con `canCancel` la tecla (`cancelKey`, default X) o
Escape llama `onEnd('cancelled')` y se muestra la tecla con `Kbd`. El avance se escribe por ref (sin re-render) y el rAF solo
corre mientras hay una corrida. Es información, no decoración: reduced motion no lo frena. `role="progressbar"` con
`aria-valuenow`.

### Text UI

`<TextUi data={{ key: 'E', text: 'Abrir' }} icons />`: pill con `Kbd` y texto. Sin `key`, solo texto o, si hay `icon` (clave
del mapa `icons`), el ícono a la izquierda. `role="status"`, sin foco ni
mouse. En el host entra y sale con `Reveal` (180 ms, solo opacidad con reduced motion); un `textui:show` nuevo reemplaza el
anterior.

### Menú de contexto

`<ContextMenu data onSelect onClose icons />`. `role="menu"` con ítems `menuitem` y tabindex móvil (una sola parada de Tab).
↑ ↓ Inicio Fin mueven y dan la vuelta, Enter / Espacio eligen, → abre un submenú, ← / Backspace / Escape vuelven y Escape en
la raíz cierra. Los deshabilitados se saltan y quedan `aria-disabled`. Una fila con descripción o metadata pasa de pill a
`rounded-lg`. `onSelect` recibe el `path` de ids; en el host, elegir o cerrar avisa a Lua (`context:select` / `context:close`)
y el menú usa `useScreenBlur`. Un ítem con `progress` (0 a 100) dibuja una barra fina bajo la etiqueta y el número tabular;
`readOnly` lo vuelve una fila de información (`role="group"`: sin foco, sin hover, no se elige y las flechas lo saltan). Con
`canClose: false` el menú no trae botón de cerrar y Escape no hace nada en la raíz (dentro de un submenú sigue volviendo).

### Input dialog y alerta

Ambos usan `Dialog`: scrim (`bg-surface-sunken/60`), `aria-modal`, foco atrapado, Escape cancela y el foco vuelve al elemento
previo. No cierran con click afuera. `InputDialog` (`role="dialog"`) valida al enviar, muestra el error junto al campo y
enfoca el primero con error; los opcionales se marcan "(opcional)". Con `allowCancel: false` no hay "Cancelar" y Escape no
cierra. `Alert` (`role="alertdialog"`) enfoca "Cancelar" cuando es `danger`; con `cancel: false` es un aviso de un botón; con
`timeout` (ms) se cierra sola con `'timeout'` y dibuja una barra fina que se vacía (animación de compositor, sin rAF en JS) y
un aviso para lectores. En el host ambos usan `useScreenBlur`.

Campos del `InputDialog` (opciones y valores completos en el [contrato](../nui/README.md#lua---ui)): `text` (con `password`,
`icon`, `clearable`), `textarea` (`rows`, contador con `maxLength`), `number` (stepper propio), `slider`, `select` y
`multi-select` (combobox + listbox propios, `searchable`, `clearable`, `maxSelected`), `checkbox`, `date` y `date-range`
(`dd/mm/aaaa`, la barra se escribe sola), `time` (`HH:mm`) y `color` (campo hexadecimal más una muestra `input[type=color]`
nativa). `disabled` deja el control visible sin editarlo ni validarlo. La validación (`required`, `min` / `max`,
`minLength` / `maxLength`, `maxSelected`, orden del rango, formato de hora y color) es pura y vive en `fieldLogic.ts`.

- **Slider**: pista y pulgar sobre roles (`role="slider"`). ← ↓ restan y → ↑ suman un `step`, Av Pág / Re Pág mueven diez pasos,
  Inicio / Fin van a los extremos; el mouse arrastra sin transición y el valor se lee a la derecha del nombre con números
  tabulares.
- **Select con `searchable`**: la lista trae una caja de filtro (sin distinguir mayúsculas ni tildes) que toma el foco; ↑ ↓ Enter
  y Escape siguen valiendo ahí.
- **Multi-select**: la lista queda abierta al elegir (Enter / Espacio alternan) y, al llegar a `maxSelected`, las demás
  opciones quedan `aria-disabled`.

### Skill check

`<SkillCheck data onResult />`: anillo con una zona (arco `accent`) y un marcador que da una vuelta; hay que pulsar la tecla
indicada (`Kbd` al centro) con el marcador dentro. Una ronda por entrada de `rounds`: easy 64° / 2,2 s, medium 44° / 1,7 s,
hard 28° / 1,3 s, o a medida `{ areaSize, speedMultiplier }` (zona de 10 a 120°, vuelta de 2,2 s dividida por el multiplicador,
acotado a ×0,25 a ×4). Acierto -> pasa a la siguiente ronda; la tecla correcta fuera de zona, otra tecla de `keys`, Escape o agotar el
tiempo -> `onResult(false)`. Una tecla fuera de `keys` se ignora. `onResult` suena una sola vez. La lógica (zona, ángulo,
veredicto) vive en `skillCheckLogic.ts` y es pura. El rAF solo corre mientras hay una ronda y escribe el ángulo por ref.
`role="status"` anuncia "Ronda N de M" y la tecla. Reduced motion no cambia nada: el marcador es el juego. El host no usa
blur ni toma el mouse; `skillcheck:input` reenvía la tecla cuando Lua tiene el foco.

### Radial

`<Radial data onSelect onClose icons />`: orbes goo en anillo (primero arriba, horario) alrededor de un centro. Cada orbe
nace del centro y se estira a su lugar (`gentle`); el centro cierra, o vuelve dentro de un submenú. `role="menu"` con
`menuitem`, tabindex móvil. → ↓ siguiente, ← ↑ anterior, Inicio Fin, Enter / Espacio eligen y abren submenús, Backspace /
Escape vuelven y Escape en la raíz cierra. Los deshabilitados se saltan y quedan `aria-disabled`. Un ítem con `keepOpen` avisa la
elección (`onSelect(path, true)`) y deja el radial abierto. El nombre del ítem activo se lee bajo el centro; sin ícono en
`icons`, el orbe muestra la inicial. Pensado para 3 a 10 ítems. La geometría
(`orbCenter`, `nextEnabled`) vive en `radialLayout.ts`. Reduced motion: los orbes saltan a su lugar. En el host usa
`useScreenBlur` y avisa `radial:select` / `radial:close`.

### Menú de lista

`<ListMenu data onSelect onChange onClose icons />` (ox_lib `registerMenu` / `showMenu`). Panel de la misma familia que el menú
de contexto (`Surface` elevado, filas con ícono, descripción y barra de `progress`), pero **no modal**: sin scrim, sin blur del
mundo y sin foco atrapado, porque el jugador sigue controlando el juego. Va pegado al **borde izquierdo, centrado en vertical**
(`z-40`, debajo de los diálogos).

- Se maneja con teclado: ↑ ↓ mueven y dan la vuelta, ← → recorren los `values` del ítem (se muestran como `‹ valor ›`; los
  chevrones también aceptan click), Enter elige o alterna la casilla, Backspace y Escape cierran si `canClose` no es `false`.
  Las teclas se escuchan en `window`: las reales, si la NUI tiene el teclado, y las que Lua reenvía con `menu:key` (el host las
  convierte en un `keydown`). Ignora las teclas de un campo de texto o de un diálogo modal.
- Con mouse: mover el puntero selecciona (un movimiento falso tras un scroll no cuenta) y click elige.
- Máximo ~8 filas visibles; después, scroll con la selección siempre a la vista. La selección es una pastilla que se desliza
  entre filas con el spring `snappy`; con reduced motion salta. El título muestra `n / total`.
- Una casilla (`checked`) usa la misma caja redondeada que los campos del `InputDialog` y alterna con Enter sin cerrar ni
  mandar `menu:select`. Elegir un ítem con `close` distinto de `false` cierra con `reason: 'select'`.
- `menu:change` se manda en cada movimiento, cambio de valor o casilla (con `cause`: `move`, `value` o `check`). El menú toma el
  foco al abrir para que Enter no active otro control de la página. La lógica pura (estado inicial, vueltas, eventos) vive en
  `listMenuLogic.ts`.
