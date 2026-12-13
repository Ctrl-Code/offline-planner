// Minimal typings for the two Node APIs vite.config.ts uses, instead of adding @types/node.
declare module 'node:child_process' {
  export function execFileSync(file: string, args: string[], options: { encoding: 'utf8'; stdio: string[] }): string;
}
declare module 'node:fs' {
  export function readFileSync(path: string, encoding: 'utf8'): string;
}
