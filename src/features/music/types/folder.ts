/** A Folder in the user's Library (glossary); no parent for the top. */
export type Folder = { id: string; name: string; parentId: string | null };

/** Where a saved item sits: in a Folder, or at the top of the Library for null. */
export type Filed = { folderId: string | null };
