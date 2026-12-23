import { describe, expect, test } from 'bun:test'
import { adoptPrototype, extendInstance, extendPrototype } from './hybrid'

// Like Nitro: members on a frozen prototype, state on the instance
interface Counter {
  readonly date: number
  readonly label: string
  add(amount: number, step?: number): number
  self(): Counter
}
const state = new WeakMap<object, number>()
const counterPrototype = Object.freeze(
  Object.create(Object.prototype, {
    date: { get: read },
    label: { value: 'counter' },
    add: {
      value(this: object, ...args: number[]) {
        return read.call(this) + args.reduce((a, b) => a + b, 0)
      },
    },
    self: {
      value(this: object) {
        return this
      },
    },
  }),
) as Counter

function read(this: object) {
  const value = state.get(this)
  if (value === undefined) {
    throw new Error('Not a hybrid object')
  }
  return value
}

const createCounter = (value: number): Counter => {
  const counter = Object.create(counterPrototype)
  state.set(counter, value)
  return counter
}

describe('extendPrototype', () => {
  const prototype = extendPrototype(counterPrototype, {
    getters: { date: (value: number) => new Date(value) },
    methods: {
      add: (native) => (amount: string) => `${native(Number(amount), 1)}`,
    },
  })

  test('converts per instance and keeps the native object', () => {
    const native = createCounter(5)
    const other = adoptPrototype(createCounter(7), prototype)
    const counter = adoptPrototype(native, prototype)

    expect(counter as unknown).toBe(native)
    expect(counter.date).toEqual(new Date(5))
    expect(counter.add('2')).toBe('8')
    expect(other.date).toEqual(new Date(7))
    // Members without an override still get the native `this`
    expect(counter.self() as unknown).toBe(native)
    expect(counter.label).toBe('counter')
    expect(Object.getPrototypeOf(Object.getPrototypeOf(counter))).toBe(
      counterPrototype,
    )
  })

  test('is idempotent, as Nitro returns the same object again', () => {
    const native = createCounter(5)
    adoptPrototype(native, prototype)
    expect(adoptPrototype(native, prototype).date).toEqual(new Date(5))
  })
})

test('extendInstance methods can be detached with bind', () => {
  const counter = extendInstance(createCounter(1), {
    add: (native) => (amount: number) => native(amount) * 10,
  })
  const add = counter.add.bind(counter)
  expect(add(2)).toBe(30)
})
