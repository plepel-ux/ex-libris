import { openLibrary } from './openLibrary';
import type { BookSource } from './types';

/** Active book source. Google Books can be added here later as a second implementation. */
export const bookSource: BookSource = openLibrary;
