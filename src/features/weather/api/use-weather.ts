"use client";

import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import type { SavedReading, Weather } from "@/features/weather/types/weather";
import { distanceKm, isFresh } from "@/features/weather/utils/reading";
import { fetchJson } from "@/lib/fetch-json";
import { queryKeys } from "@/lib/query-keys";

const TEN_MINUTES = 10 * 60 * 1000;
const NEAR_KM = 25;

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

const isLimit = (error: unknown) => error instanceof Error && error.message === "limit";

/**
 * The Weather where the phone is (docs/adr/0021): the saved reading while it is under six hours
 * old and within 25 km, else a new one, which is saved. Asks for the location only while enabled
 * (a key is saved). Without a location, or with today's calls used up, the saved reading still shows.
 */
export const useWeather = (
  enabled: boolean,
  saved: SavedReading | undefined,
  keep: (reading: SavedReading) => void,
) =>
  useQuery({
    queryKey: queryKeys.weather.current(saved ?? {}).queryKey,
    queryFn: async () => {
      const fresh = saved && isFresh(saved) ? saved : undefined;
      let position: GeolocationPosition;
      try {
        position = await currentPosition();
      } catch (error) {
        if (fresh) return fresh.weather;
        throw error;
      }
      const here = {
        lat: rounded(position.coords.latitude),
        lon: rounded(position.coords.longitude),
      };
      if (fresh && distanceKm(fresh, here) <= NEAR_KM) return fresh.weather;
      try {
        const search = new URLSearchParams({ lat: String(here.lat), lon: String(here.lon) });
        const weather = await fetchJson<Weather>(`/api/weather?${search}`);
        keep({ weather, ...here });
        return weather;
      } catch (error) {
        // Out of calls for today: the last reading, however old or far, beats none
        if (saved && isLimit(error)) return saved.weather;
        throw error;
      }
    },
    enabled,
    // Saving a new reading changes the key; keep showing it while the new key settles
    placeholderData: keepPreviousData,
    staleTime: TEN_MINUTES,
    // A denied location or a refused key stays so until the user acts; the next visit asks again
    retry: false,
  });

/** Saves the user's Weather Key (checked by OpenWeather first), or removes it with null. */
export const useSetWeatherKey = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (key: string | null) =>
      fetchJson<{ saved: boolean }>("/api/profile/weather-key", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ key }),
      }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.weather._def }),
  });
};
