/** The Photo of the Day: which photo, and where and when it was taken, each null when unknown. */
export type PhotoOfTheDay = {
  // Immich's id for the photo, which its picture is served by
  id: string;
  place: string | null;
  // The camera's own date and time at the place, written as if it were UTC
  takenAt: string | null;
};

/** The Photo of the Day, or none when the Photo Album is empty or Immich does not answer. */
export type PhotoResult = { ok: true; photo: PhotoOfTheDay } | { ok: false };
