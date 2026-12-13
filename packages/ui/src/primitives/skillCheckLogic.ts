import type { SkillDifficulty, SkillRound } from '@adastrarp/nui'

/**
 * Ancho de la zona en grados y tiempo de una vuelta completa, por dificultad.
 *
 * Comparación con ox_lib (zona / vuelta): easy 50° / 2000 ms, medium 40° / 1333 ms (×1,5), hard 25° / 1143 ms (×1,75).
 * Las nuestras son algo más generosas (64° / 2200, 44° / 1700, 28° / 1300): con mouse y teclado el reflejo se mide
 * contra un anillo más chico y la zona de ox_lib en `hard` (25°) queda en el límite de lo legible. Una ronda a medida
 * (`{ areaSize, speedMultiplier }`) toma el `areaSize` tal cual (ox_lib) y aplica el multiplicador sobre la vuelta de
 * `easy` nuestra (2200 ms en vez de 2000: un 10 % más lenta que ox_lib a igual multiplicador), ver `roundShape`.
 */
export const DIFFICULTY: Record<
  SkillDifficulty,
  { zone: number; duration: number }
> = {
  easy: { zone: 64, duration: 2200 },
  medium: { zone: 44, duration: 1700 },
  hard: { zone: 28, duration: 1300 },
}

/** Límites de una ronda a medida: la zona entre 10° (apenas legible) y 120°, la velocidad entre ×0,25 y ×4. */
export const CUSTOM_ZONE = { min: 10, max: 120 } as const
export const CUSTOM_SPEED = { min: 0.25, max: 4 } as const

const clamp = (v: number, min: number, max: number) =>
  Math.min(max, Math.max(min, v))

/**
 * Zona y duración de una ronda. A medida: `zone = areaSize` (en 10 a 120°) y `duration = easy / speedMultiplier`, con
 * el multiplicador en ×0,25 a ×4 para que una vuelta nunca baje de ~550 ms ni suba de 8,8 s.
 */
export function roundShape(round: SkillRound): {
  zone: number
  duration: number
} {
  if (typeof round === 'string') return DIFFICULTY[round]
  const speed = clamp(round.speedMultiplier, CUSTOM_SPEED.min, CUSTOM_SPEED.max)
  return {
    zone: clamp(round.areaSize, CUSTOM_ZONE.min, CUSTOM_ZONE.max),
    duration: Math.round(DIFFICULTY.easy.duration / speed),
  }
}

/** La zona nunca arranca pegada al inicio: hay que dar tiempo a leer la tecla antes del primer cruce posible. */
const ZONE_FROM = 70

export interface Round {
  difficulty: SkillDifficulty | 'custom'
  /** Grados desde arriba, en sentido horario. */
  zoneStart: number
  zoneSize: number
  duration: number
  key: string
}

export function createRound(
  difficulty: SkillRound,
  keys: string[],
  rand: () => number = Math.random,
): Round {
  const { zone, duration } = roundShape(difficulty)
  const room = 360 - zone - ZONE_FROM
  return {
    difficulty: typeof difficulty === 'string' ? difficulty : 'custom',
    zoneStart: ZONE_FROM + Math.floor(rand() * room),
    zoneSize: zone,
    duration,
    key: keys[Math.floor(rand() * keys.length)] ?? keys[0] ?? 'e',
  }
}

/** Ángulo del marcador a los `elapsed` ms (0 a 360). */
export const markerAngle = (elapsed: number, duration: number): number =>
  Math.min(360, Math.max(0, (elapsed / duration) * 360))

export const inZone = (angle: number, round: Round): boolean =>
  angle >= round.zoneStart && angle <= round.zoneStart + round.zoneSize

/**
 * Qué hace una tecla en una ronda. La correcta en zona acierta; la correcta fuera de zona o cualquier otra tecla de
 * la lista falla; una tecla que no está en la lista se ignora (no castiga un roce a otra tecla del juego).
 */
export function judgeKey(
  pressed: string,
  angle: number,
  round: Round,
  keys: string[],
): 'hit' | 'miss' | 'ignore' {
  const k = pressed.toLowerCase()
  if (!keys.includes(k)) return 'ignore'
  return k === round.key.toLowerCase() && inZone(angle, round) ? 'hit' : 'miss'
}
