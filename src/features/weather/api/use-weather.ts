"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";

import type { SavedReading, Weather } from "@/features/weather/types/weather";
import { isFresh, isWorthShowing } from "@/features/weather/utils/reading";
import { fetchJson } from "@/lib/fetch-json";
import { queryKeys } from "@/lib/query-keys";

const TEN_MINUTES = 10 * 60 * 1000;

// Coarse and up to ten minutes old is plenty for Weather, and spares the phone's GPS
const currentPosition = () =>
  new Promise<GeolocationPosition>((resolve, reject) => {
    navigator.geolocation.getCurrentPosition(resolve, reject, {
      maximumAge: TEN_MINUTES,
      timeout: 15_000,
    });
  });

// About a kilometre, here already, so no log on the way holds the exact place
const rounded = (degrees: number) => Math.round(degrees * 100) / 100;

/**
 * The Weather where the phone is (docs/adr/0029): the saved reading while it is under ten minutes
 * old, without asking for the location, else a new one, which is saved. When no new one can be
 * read, a saved reading under six hours old still shows.
 */
export const useWeather = (
  saved: SavedReading | undefined,
  keep: (reading: SavedReading) => void,
) =>
  useQuery({
    queryKey: queryKeys.weather.current(saved ?? {}).queryKey,
    queryFn: async () => {
      if (saved && isFresh(saved)) return saved.weather;
      try {
        const { coords } = await currentPosition();
        const search = new URLSearchParams({
          lat: String(rounded(coords.latitude)),
          lon: String(rounded(coords.longitude)),
        });
        // Timed by the phone's own clock, which judges its age: a phone running fast would
        // otherwise find a reading by the server's clock stale at once, and read again and again
        const weather = {
          ...(await fetchJson<Weather>(`/api/weather?${search}`)),
          readAt: new Date().toISOString(),
        };
        keep({ weather });
        return weather;
      } catch (error) {
        // No location, no answer or no calls left: a reading under six hours old beats none
        if (saved && isWorthShowing(saved)) return saved.weather;
        throw error;
      }
    },
    // Saving a new reading changes the key; keep showing it while the new key settles
    placeholderData: keepPreviousData,
    // Each mount and return to the app asks queryFn, which alone judges a reading's age
    staleTime: 0,
    // A denied location stays so until the user acts; the next visit asks again
    retry: false,
  });
