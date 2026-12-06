// createSyncAccessHandle is typed only in TypeScript's worker library
type SyncAccess = {
  truncate: (size: number) => void;
  write: (bytes: Uint8Array, options: { at: number }) => number;
  flush: () => void;
  close: () => void;
};
type WorkerFileHandle = FileSystemFileHandle & {
  createSyncAccessHandle: () => Promise<SyncAccess>;
};

/** A piece of a Local Copy to write: the folder and file, where the piece starts, and its bytes. */
export type WritePiece = { folder: string; name: string; position: number; data: Blob };

/**
 * Writes the piece in place and cuts off whatever followed. Runs in a Web Worker, the only place
 * with createSyncAccessHandle: createWritable would copy the whole file for every piece.
 */
const writePiece = async ({ folder, name, position, data }: WritePiece) => {
  const dir = await (await navigator.storage.getDirectory()).getDirectoryHandle(folder);
  const file = (await dir.getFileHandle(name, { create: true })) as WorkerFileHandle;
  const access = await file.createSyncAccessHandle();
  try {
    access.truncate(position);
    access.write(new Uint8Array(await data.arrayBuffer()), { at: position });
    access.flush();
  } finally {
    access.close();
  }
};

// Each request brings its own port; the answer is null, or the error as text
self.onmessage = ({ data, ports: [reply] }: MessageEvent<WritePiece>) => {
  writePiece(data).then(
    () => reply?.postMessage(null),
    (error: unknown) => reply?.postMessage(String(error)),
  );
};
