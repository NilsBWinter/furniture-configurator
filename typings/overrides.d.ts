interface ObjectConstructor {
  hasKey<K extends string>(
    obj: unknown,
    k: K
  ): obj is {
    [_ in K]: unknown;
  };
}
