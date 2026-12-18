import { z } from 'zod';

/**
 * Lenient schemas: every field is optional and unknown fields are ignored.
 * Wrong types turn into `undefined` instead of failing the whole response.
 */
const str = z.string().optional().catch(undefined);
const num = z.number().optional().catch(undefined);
const strArr = z.array(z.string()).optional().catch(undefined);
const keyRef = z.object({ key: z.string() });
const keyArr = z.array(keyRef).optional().catch(undefined);
const text = z.union([z.string(), z.object({ value: z.string() })]).optional().catch(undefined);

export const searchEditionSchema = z.object({
  key: z.string(),
  title: str,
  subtitle: str,
  cover_i: num,
  language: strArr,
  publisher: strArr,
  publish_date: strArr,
  isbn: strArr,
});

export const searchDocSchema = z.object({
  key: z.string(),
  title: z.string(),
  subtitle: str,
  author_name: strArr,
  author_key: strArr,
  first_publish_year: num,
  cover_i: num,
  edition_count: num,
  subject: strArr,
  number_of_pages_median: num,
  editions: z
    .object({ docs: z.array(searchEditionSchema).catch([]) })
    .optional()
    .catch(undefined),
});

export const searchResponseSchema = z.object({
  numFound: num,
  docs: z.array(z.unknown()).catch([]),
});

export const editionSchema = z.object({
  key: z.string(),
  title: z.string(),
  subtitle: str,
  authors: keyArr,
  publishers: strArr,
  publish_date: str,
  languages: keyArr,
  number_of_pages: num,
  isbn_10: strArr,
  isbn_13: strArr,
  covers: z.array(z.number()).optional().catch(undefined),
  works: keyArr,
  series: strArr,
  subjects: strArr,
  description: text,
});

export const workSchema = z.object({
  key: z.string(),
  title: str,
  subtitle: str,
  authors: z
    .array(z.object({ author: keyRef.optional().catch(undefined) }))
    .optional()
    .catch(undefined),
  description: text,
  subjects: strArr,
  subject_places: strArr,
  first_publish_date: str,
  covers: z.array(z.number()).optional().catch(undefined),
});

export const authorSchema = z.object({ key: z.string(), name: str, personal_name: str });

export const editionsResponseSchema = z.object({
  size: num,
  entries: z.array(z.unknown()).catch([]),
});

export type SearchDoc = z.infer<typeof searchDocSchema>;
export type SearchEdition = z.infer<typeof searchEditionSchema>;
export type OlEdition = z.infer<typeof editionSchema>;
export type OlWork = z.infer<typeof workSchema>;
