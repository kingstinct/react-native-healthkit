/**
 * Gives native hybrid objects public signatures without wrapping them.
 *
 * Nitro defines a class's members on a prototype that is not configurable (and
 * frozen in debug builds), so they can't be replaced there. Instead an extended
 * prototype is put between the instance and the native one. The instance itself
 * stays the one Nitro created: it can be passed back to native, `equals` and
 * `dispose` work, and members that need no conversion are untouched.
 */

// biome-ignore lint/suspicious/noExplicitAny: must accept any function signature
type AnyFunction = (...args: any[]) => any

// Every object literal has a `toString`, which would fail the constraints below
type OverridableKey<K> = K extends 'toString' ? never : K

/** For each method, a function from the native method to the public one. */
export type MethodOverrides<TNative> = {
  [K in keyof TNative as OverridableKey<K>]?: TNative[K] extends AnyFunction
    ? (native: TNative[K]) => AnyFunction
    : never
}

/** For each property, a function from the native value to the public one. */
export type GetterOverrides<TNative> = {
  [K in keyof TNative as OverridableKey<K>]?: (value: TNative[K]) => unknown
}

type Overridden<TOverrides> = {
  [K in keyof TOverrides]: TOverrides[K] extends AnyFunction
    ? ReturnType<TOverrides[K]>
    : never
}

/** `TNative` with the overridden members' types replaced. */
export type Extended<TNative, TMethods, TGetters = unknown> = Omit<
  TNative,
  keyof TMethods | keyof TGetters
> &
  Overridden<TMethods> &
  Readonly<Overridden<TGetters>>

/** Creates the prototype to pass to {@link adoptPrototype}. */
export const extendPrototype = <
  TNative extends object,
  TMethods extends MethodOverrides<TNative>,
  TGetters extends GetterOverrides<TNative>,
>(
  prototype: TNative,
  overrides: { methods: TMethods; getters: TGetters },
): Extended<TNative, TMethods, TGetters> => {
  const extended = Object.create(prototype)
  // Typed per member above; here every override is just a function
  const methods = overrides.methods as unknown as Record<string, AnyFunction>
  const getters = overrides.getters as unknown as Record<string, AnyFunction>

  for (const [name, override] of Object.entries(methods)) {
    Object.defineProperty(extended, name, {
      configurable: true,
      enumerable: true,
      value(this: TNative, ...args: unknown[]) {
        const native: AnyFunction = Reflect.get<object, string>(
          prototype,
          name,
          this,
        )
        return override(native.bind(this))(...args)
      },
      writable: true,
    })
  }

  for (const [name, override] of Object.entries(getters)) {
    Object.defineProperty(extended, name, {
      configurable: true,
      enumerable: true,
      get(this: TNative) {
        return override(Reflect.get(prototype, name, this))
      },
    })
  }

  return extended
}

/** Makes `instance` use an extended prototype. Safe to repeat. */
export const adoptPrototype = <TExtended extends object>(
  instance: object,
  prototype: TExtended,
): TExtended => Object.setPrototypeOf(instance, prototype)

/** {@link extendPrototype} for a class with a single instance. */
export const extendInstance = <
  TNative extends object,
  TMethods extends MethodOverrides<TNative>,
>(
  instance: TNative,
  methods: TMethods,
): Extended<TNative, TMethods> =>
  adoptPrototype(
    instance,
    extendPrototype(Object.getPrototypeOf(instance) as TNative, {
      methods,
      getters: {},
    }),
  )
