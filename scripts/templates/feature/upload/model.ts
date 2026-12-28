import { z } from 'zod';

/** A stored file, as the API describes it. */
export const __entity__Schema = z.object({
  id: z.string(),
  name: z.string(),
  size: z.number(),
  uploadedAt: z.iso.datetime(),
});
export type __Entity__ = z.infer<typeof __entity__Schema>;

export const __entity__ListSchema = z.array(__entity__Schema);

/** What may be uploaded. The server decides; this only answers sooner. */
export const __ENTITY___TYPES = ['application/pdf', 'image/png', 'image/jpeg'];
export const __ENTITY___MAX_BYTES = 10_000_000;

export type __Entity__Problem = 'type' | 'size' | 'empty';

/** Why a file cannot be uploaded, before it is sent. */
export const find__Entity__Problem = ({
  type,
  size,
}: Pick<File, 'type' | 'size'>): __Entity__Problem | null => {
  if (!__ENTITY___TYPES.includes(type)) return 'type';
  if (size > __ENTITY___MAX_BYTES) return 'size';
  return size === 0 ? 'empty' : null;
};
