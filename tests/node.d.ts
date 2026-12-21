declare module 'node:fs' { export function readFileSync(p: string): Uint8Array; export function readFileSync(p: string, enc: 'utf8'): string; export function readdirSync(p: string): string[] }
declare module 'node:zlib' { export function gunzipSync(b: Uint8Array): { toString(): string } }
