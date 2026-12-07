"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import type { Weather } from "@/features/weather/types/weather";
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

/** The Weather where the phone is now; asks for the location only while enabled (a key is saved). */
export const useWeather = (enabled: boolean) =>
  useQuery({
    queryKey: queryKeys.weather.current.queryKey,
    queryFn: async () => {
      const { coords } = await currentPosition();
      // Rounded here too (about a kilometre), so no log on the way holds the exact place
      const search = new URLSearchParams({
        lat: coords.latitude.toFixed(2),
        lon: coords.longitude.toFixed(2),
      });
      return fetchJson<Weather>(`/api/weather?${search}`);
    },
    enabled,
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
    onSuccess: () => {
      queryClient.removeQueries({ queryKey: queryKeys.weather.current.queryKey });
    },
  });
};
