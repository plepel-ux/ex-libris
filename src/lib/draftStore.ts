import type { BookDraft } from '../domain/types';

/** Hands a prefilled draft from the search screens to the form (objects don't fit into route params). */
const drafts = new Map<string, BookDraft>();
let counter = 0;

export function putDraft(d: BookDraft): string {
  const key = `d${++counter}`;
  drafts.set(key, d);
  if (drafts.size > 10) drafts.delete(drafts.keys().next().value as string);
  return key;
}

export function getDraft(key: string | undefined): BookDraft | undefined {
  return key ? drafts.get(key) : undefined;
}
