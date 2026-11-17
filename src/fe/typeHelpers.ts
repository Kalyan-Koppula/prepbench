// Assertion helpers available to every type challenge's tests, in the build
// checker and in the browser editor.
export const TYPE_TEST_HELPERS = `type Equal<X, Y> = (<T>() => T extends X ? 1 : 2) extends (<T>() => T extends Y ? 1 : 2) ? true : false;
type NotEqual<X, Y> = true extends Equal<X, Y> ? false : true;
type Expect<T extends true> = T;
type ExpectFalse<T extends false> = T;
type IsAny<T> = 0 extends 1 & T ? true : false;
type NotAny<T> = true extends IsAny<T> ? false : true;
`
