/** Prefixes a public/ path with the deploy base path (empty except on project Pages sites). */
export const asset = (path: string) => `${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}${path}`;
