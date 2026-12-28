// Bun runs `bun test`, but the component tests only need `mock.module`; keeping
// this tiny declaration avoids pulling Bun's global fetch types into the app.
declare module 'bun:test' {
  export const mock: {
    module(name: string, factory: () => unknown): void
  }
}
