import { SourceError } from '../../sources/types';
import { t } from '../../strings/de';

export function sourceErrorMessage(e: unknown): string {
  if (e instanceof SourceError) return t.add.errors[e.kind];
  return t.errors.generic;
}

export function isAbortError(e: unknown): boolean {
  return (e as { name?: string })?.name === 'AbortError';
}
