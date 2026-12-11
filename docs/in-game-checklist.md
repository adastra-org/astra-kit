# Verificación en el juego (pendiente)

Todo lo de abajo está sin probar en FiveM. Lo único verificado es: tests (`bun test`), typecheck, lint, build del lab y capturas del
lab en Edge (Chromium de escritorio). Marcar `[x]` solo tras probarlo en el cliente.

## Compatibilidad CEF

- [x] Versión de Chromium del CEF de FiveM: `libcef.dll` 144.19.59-cfx-m144-osr (Chromium 144.0.7559.264, modo OSR). Fuente: FileVersion de
      `%LOCALAPPDATA%\FiveM\FiveM.app\bin\libcef.dll` en la máquina de desarrollo, 2026-11-13. Tailwind v4 (Chrome >= 111), `color-mix()`,
      `@property`, CSS nesting y `mask-composite` están soportados. Riesgo resuelto para el cliente de esta máquina; si el servidor fija otro
      artefacto de FiveM, repetir la lectura.
- [ ] Las fuentes (woff2 bundleadas por Vite en `web/dist`) cargan desde `nui://`.

## Bridge

- [ ] `fetchNui` llega al `RegisterNUICallback` y la respuesta (`cb`) vuelve parseada.
- [ ] `GetParentResourceName` devuelve el resource real; `isEnvBrowser()` es `false` en el juego (`window.invokeNative`).
- [ ] `SendNUIMessage` -> `useNuiEvent` / `useNuiVisibility` (`show` / `hide`).
- [ ] Escape con `SetNuiFocus(true, true)` llega a la NUI y cierra; el foco vuelve al juego.
- [ ] `adastra:screenblur` aplica `TriggerScreenblurFadeIn` / `FadeOut` y no queda colgado al reiniciar el resource.
      Firmas verificadas en los natives (`BOOL ...(float transitionTime)`, ms); su comportamiento real no.

## Glass

- [ ] Confirmar que `backdrop-filter` no difumina el mundo (premisa del diseño). Si lo hiciera, `fake` deja de ser la única opción.
- [ ] `fake` sobre escenas reales (día, noche, interiores, cielo): legibilidad del texto.
- [ ] `backdrop` + `refraction` sobre DOM real (teléfono npwd con wallpaper).
- [ ] `prefers-reduced-transparency` llega a CEF; si no, el ajuste `data-glass="solid"` desde las opciones del jugador.
- [ ] Costo de frame con varios paneles glass abiertos (fake) y con `backdrop` (referencia: sin NUI abierta).
- [ ] Transparencia real: `html, body { background: transparent }` y nada de fondo opaco heredado.

## Publicación

- [ ] Primer `bun run release` de cada paquete y confirmar el scope `@adastrarp` en npm (org creada por Faku; `@adastra` es de otra cuenta).
- [ ] Repo `adastra-org/astra-kit` en GitHub (no creado) y Trusted Publishing, si se quiere CI.

## Goo (HUD de pills)

- [ ] Costo en CEF: fila de estado + velocímetro animando a la vez, sin caída de FPS del juego (`resmon` / perfil de CEF).
- [ ] En reposo no queda rAF corriendo (DevTools de la NUI: Performance, 5 s quietos).
- [ ] Minimapa real: la fila de estado y el velocímetro alternativo se anclan al borde del minimapa con cualquier safezone y
      relación de aspecto (16:9, 21:9).
- [ ] Legibilidad del anillo y del número sobre escenas claras (mediodía) y oscuras.

## Primitivas (paridad con ox_lib)

- [ ] `menu:key`: con `SetNuiFocus(false, true)` (teclado del juego, cursor no) las teclas reenviadas por Lua mueven el menú de lista y
      Enter / Backspace no disparan otra cosa del juego.
- [ ] Menú de lista con la NUI con foco: toma el foco al abrir y las flechas reales lo mueven sin doble acción.
- [ ] `input[type=color]` nativo: si CEF OSR no abre el selector, el campo hexadecimal sigue siendo suficiente.
- [ ] Slider: el arrastre con el mouse sigue al puntero en OSR (`setPointerCapture`).
- [ ] Alerta con `timeout`: la barra se vacía a la velocidad correcta y `alert:result` llega con `timeout`.
- [ ] Skill check con `{ areaSize, speedMultiplier }` de recursos reales de ox_lib: la dificultad se siente comparable.
