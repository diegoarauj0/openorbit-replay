export function formatErrorForLog(error: unknown): string {
  return error instanceof Error ? (error.stack ?? String(error)) : String(error);
}
