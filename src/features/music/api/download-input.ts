import { z } from "zod";

/** Which Download a route is about: picture and sound, or sound only. */
export const downloadKind = z.enum(["video", "audio"]);

export type DownloadKind = z.infer<typeof downloadKind>;
