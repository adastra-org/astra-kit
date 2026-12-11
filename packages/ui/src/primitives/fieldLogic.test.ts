import { describe, expect, test } from 'bun:test'
import type { InputField } from '@adastrarp/nui'
import {
  emptyRaw,
  filterOptions,
  initial,
  isEmptyRaw,
  maskHex,
  maskTime,
  sliderBounds,
  sliderKey,
  snapSlider,
  toValue,
  toggleOption,
  validate,
} from './fieldLogic'

const f = (
  over: Partial<InputField> & Pick<InputField, 'type'>,
): InputField => ({
  id: 'x',
  label: 'Campo',
  ...over,
})

describe('máscaras', () => {
  test('maskTime pone los dos puntos y corta en 4 dígitos', () => {
    expect(maskTime('9')).toBe('9')
    expect(maskTime('093')).toBe('09:3')
    expect(maskTime('0930')).toBe('09:30')
    expect(maskTime('09:3011')).toBe('09:30')
    expect(maskTime('ab')).toBe('')
  })

  test('maskHex antepone # y descarta lo que no es hexadecimal', () => {
    expect(maskHex('')).toBe('')
    expect(maskHex('1a2B3c')).toBe('#1a2B3c')
    expect(maskHex('#1a2b3cff')).toBe('#1a2b3c')
    expect(maskHex('zz')).toBe('')
  })
})

describe('initial', () => {
  test('cada tipo arranca con su valor crudo', () => {
    expect(initial(f({ type: 'text' }))).toBe('')
    expect(initial(f({ type: 'text', default: 'hola' }))).toBe('hola')
    expect(initial(f({ type: 'checkbox', default: true }))).toBe(true)
    expect(initial(f({ type: 'date', default: '2026-11-21' }))).toBe(
      '21/11/2026',
    )
    expect(
      initial(f({ type: 'date-range', default: ['2026-01-02', '2026-03-04'] })),
    ).toEqual(['02/01/2026', '04/03/2026'])
    expect(initial(f({ type: 'date-range' }))).toEqual(['', ''])
    expect(initial(f({ type: 'multi-select', default: ['a', 'b'] }))).toEqual([
      'a',
      'b',
    ])
    expect(initial(f({ type: 'multi-select' }))).toEqual([])
    expect(initial(f({ type: 'slider', min: 10, max: 20 }))).toBe('10')
    expect(initial(f({ type: 'slider', default: 15 }))).toBe('15')
  })

  test('isEmptyRaw / emptyRaw', () => {
    expect(isEmptyRaw(f({ type: 'text' }), '  ')).toBe(true)
    expect(isEmptyRaw(f({ type: 'multi-select' }), [])).toBe(true)
    expect(isEmptyRaw(f({ type: 'date-range' }), ['', ''])).toBe(true)
    expect(isEmptyRaw(f({ type: 'date-range' }), ['01/01/2026', ''])).toBe(
      false,
    )
    expect(isEmptyRaw(f({ type: 'checkbox' }), false)).toBe(false)
    expect(emptyRaw(f({ type: 'multi-select' }))).toEqual([])
    expect(emptyRaw(f({ type: 'date-range' }))).toEqual(['', ''])
    expect(emptyRaw(f({ type: 'text' }))).toBe('')
  })
})

describe('validate', () => {
  test('required y vacíos opcionales', () => {
    expect(validate(f({ type: 'text', required: true }), '  ')).toBe(
      'Este campo es obligatorio.',
    )
    expect(validate(f({ type: 'text' }), '')).toBeUndefined()
    expect(validate(f({ type: 'textarea', required: true }), '')).toBe(
      'Este campo es obligatorio.',
    )
    expect(validate(f({ type: 'checkbox', required: true }), false)).toBe(
      'Debes marcar esta casilla.',
    )
    expect(validate(f({ type: 'time', required: true }), '')).toBe(
      'Este campo es obligatorio.',
    )
  })

  test('number y slider: rango', () => {
    for (const type of ['number', 'slider'] as const) {
      const field = f({ type, min: 1, max: 5 })
      expect(validate(field, '0')).toBe('El mínimo es 1.')
      expect(validate(field, '6')).toBe('El máximo es 5.')
      expect(validate(field, 'abc')).toBe('Escribe un número.')
      expect(validate(field, '3')).toBeUndefined()
    }
  })

  test('minLength y maxLength en text y textarea', () => {
    for (const type of ['text', 'textarea'] as const) {
      const field = f({ type, minLength: 3, maxLength: 5 })
      expect(validate(field, 'ab')).toBe('Escribe al menos 3 caracteres.')
      expect(validate(field, 'abcdef')).toBe(
        'Escribe como máximo 5 caracteres.',
      )
      expect(validate(field, 'abcd')).toBeUndefined()
      // un opcional vacío no se mide
      expect(validate(field, '')).toBeUndefined()
    }
  })

  test('multi-select: required y maxSelected', () => {
    const field = f({ type: 'multi-select', required: true, maxSelected: 2 })
    expect(validate(field, [])).toBe('Elige al menos una opción.')
    expect(validate(field, ['a', 'b', 'c'])).toBe('Elige como máximo 2.')
    expect(validate(field, ['a'])).toBeUndefined()
    expect(validate(f({ type: 'multi-select' }), [])).toBeUndefined()
  })

  test('time y color', () => {
    expect(validate(f({ type: 'time' }), '24:00')).toBe(
      'Escribe una hora en formato HH:mm.',
    )
    expect(validate(f({ type: 'time' }), '09:5')).toBe(
      'Escribe una hora en formato HH:mm.',
    )
    expect(validate(f({ type: 'time' }), '23:59')).toBeUndefined()
    expect(validate(f({ type: 'color' }), '#12')).toBe(
      'Escribe un color como #1a2b3c.',
    )
    expect(validate(f({ type: 'color' }), '#1A2b3C')).toBeUndefined()
  })

  test('date-range: ambas fechas, reales y en orden', () => {
    const field = f({ type: 'date-range', required: true })
    expect(validate(field, ['', ''])).toBe('Este campo es obligatorio.')
    expect(validate(f({ type: 'date-range' }), ['', ''])).toBeUndefined()
    expect(validate(field, ['01/01/2026', ''])).toBe('Completa las dos fechas.')
    expect(validate(field, ['31/02/2026', '01/03/2026'])).toBe(
      'Escribe fechas reales en formato dd/mm/aaaa.',
    )
    expect(validate(field, ['10/03/2026', '09/03/2026'])).toBe(
      'La fecha final no puede ser anterior a la inicial.',
    )
    expect(validate(field, ['10/03/2026', '10/03/2026'])).toBeUndefined()
    expect(validate(field, ['09/03/2026', '10/03/2026'])).toBeUndefined()
  })

  test('un campo disabled no se valida', () => {
    expect(
      validate(f({ type: 'text', required: true, disabled: true }), ''),
    ).toBeUndefined()
  })
})

describe('toValue', () => {
  test('tipos escalares', () => {
    expect(toValue(f({ type: 'number' }), '12')).toBe(12)
    expect(toValue(f({ type: 'number' }), '')).toBeNull()
    expect(toValue(f({ type: 'slider', min: 3 }), '')).toBe(3)
    expect(toValue(f({ type: 'slider' }), '40')).toBe(40)
    expect(toValue(f({ type: 'textarea' }), ' a\nb ')).toBe(' a\nb ')
    expect(toValue(f({ type: 'time' }), '09:30')).toBe('09:30')
    expect(toValue(f({ type: 'time' }), '')).toBeNull()
    expect(toValue(f({ type: 'color' }), '#1A2B3C')).toBe('#1a2b3c')
    expect(toValue(f({ type: 'color' }), '')).toBeNull()
    expect(toValue(f({ type: 'checkbox' }), true)).toBe(true)
  })

  test('multi-select sale en el orden de las opciones', () => {
    const field = f({
      type: 'multi-select',
      options: [
        { value: 'a', label: 'A' },
        { value: 'b', label: 'B' },
        { value: 'c', label: 'C' },
      ],
    })
    expect(toValue(field, ['c', 'a'])).toEqual(['a', 'c'])
    expect(toValue(field, [])).toEqual([])
    // un valor que ya no es una opción se descarta
    expect(toValue(field, ['z', 'b'])).toEqual(['b'])
  })

  test('date-range sale en YYYY-MM-DD o null', () => {
    const field = f({ type: 'date-range' })
    expect(toValue(field, ['01/02/2026', '03/04/2026'])).toEqual([
      '2026-02-01',
      '2026-04-03',
    ])
    expect(toValue(field, ['', ''])).toBeNull()
  })
})

describe('listas', () => {
  const options = [
    { value: 'a', label: 'Árbol' },
    { value: 'b', label: 'Barco' },
    { value: 'c', label: 'Camión' },
  ]

  test('filterOptions ignora mayúsculas y tildes', () => {
    expect(filterOptions(options, '')).toBe(options)
    expect(filterOptions(options, 'arb').map((o) => o.value)).toEqual(['a'])
    expect(filterOptions(options, 'CAMION').map((o) => o.value)).toEqual(['c'])
    expect(filterOptions(options, 'r').map((o) => o.value)).toEqual(['a', 'b'])
    expect(filterOptions(options, 'zzz')).toEqual([])
  })

  test('toggleOption agrega, quita y respeta el máximo', () => {
    expect(toggleOption(['a'], 'b')).toEqual(['a', 'b'])
    expect(toggleOption(['a', 'b'], 'a')).toEqual(['b'])
    expect(toggleOption(['a', 'b'], 'c', 2)).toEqual(['a', 'b'])
    // al tope, quitar sigue funcionando
    expect(toggleOption(['a', 'b'], 'b', 2)).toEqual(['a'])
  })
})

describe('slider', () => {
  test('sliderBounds: defaults y correcciones', () => {
    expect(sliderBounds(f({ type: 'slider' }))).toEqual({
      min: 0,
      max: 100,
      step: 1,
    })
    expect(
      sliderBounds(f({ type: 'slider', min: 10, max: 5, step: 0 })),
    ).toEqual({ min: 10, max: 10, step: 1 })
  })

  test('snapSlider acota y alinea al paso sin arrastrar decimales', () => {
    const b = { min: 0, max: 1, step: 0.1 }
    expect(snapSlider(0.30000000000000004, b)).toBe(0.3)
    expect(snapSlider(0.74, b)).toBe(0.7)
    expect(snapSlider(5, b)).toBe(1)
    expect(snapSlider(-5, b)).toBe(0)
    expect(snapSlider(8, { min: 5, max: 20, step: 5 })).toBe(10)
    // el tope no alineado al paso nunca se pasa
    expect(snapSlider(10, { min: 0, max: 10, step: 4 })).toBe(10)
  })

  test('sliderKey: flechas, páginas, Inicio y Fin; otras teclas no son suyas', () => {
    const b = { min: 0, max: 100, step: 5 }
    expect(sliderKey('ArrowRight', 50, b)).toBe(55)
    expect(sliderKey('ArrowUp', 50, b)).toBe(55)
    expect(sliderKey('ArrowLeft', 50, b)).toBe(45)
    expect(sliderKey('ArrowDown', 0, b)).toBe(0)
    expect(sliderKey('PageUp', 20, b)).toBe(70)
    expect(sliderKey('PageDown', 20, b)).toBe(0)
    expect(sliderKey('Home', 50, b)).toBe(0)
    expect(sliderKey('End', 50, b)).toBe(100)
    expect(sliderKey('a', 50, b)).toBeNull()
  })
})
