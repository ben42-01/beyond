/** An IPC rejection's own message, without Electron's "Error invoking remote method" wrapper. */
export const message = (e: unknown): string =>
  (e instanceof Error ? e.message : String(e)).replace(/^Error invoking remote method '[^']+': (Error: )?/, '')
