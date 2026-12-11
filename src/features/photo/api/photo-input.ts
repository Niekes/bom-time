import { z } from "zod";

/** The photo whose picture the image route sends: an Immich id, so a browser cannot steer the path. */
export const photoImageInput = z.object({ id: z.guid() });
