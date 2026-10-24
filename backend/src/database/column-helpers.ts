/**
 * Shared TypeORM column helpers.
 *
 * PostgreSQL returns `numeric`/`decimal` columns as strings. ByteFlow's
 * services and API responses have always used numbers (the JSON store kept
 * them as numbers), so every money/quantity column uses this transformer to
 * keep the in-process shape unchanged.
 */
export const numericTransformer = {
  to: (value?: number | null): number | null =>
    value === undefined || value === null || value === ("" as any)
      ? null
      : Number(value),
  from: (value?: string | number | null): number | null =>
    value === undefined || value === null ? null : Number(value),
};
