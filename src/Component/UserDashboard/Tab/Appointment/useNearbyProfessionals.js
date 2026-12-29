import { useEffect, useState } from "react";
import axiosInstance from "../../../../axiosConfig";

export default function useNearbyProfessionals(active) {
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!active) return undefined;
    let cancelled = false;
    setResults([]);
    setError("");
    setLoading(true);
    if (!navigator.geolocation) {
      setLoading(false);
      setError("Your browser does not support location. Use the city search to find professionals.");
      return undefined;
    }
    navigator.geolocation.getCurrentPosition(async ({ coords }) => {
      try {
        const { data } = await axiosInstance.post("/api/auth/nearby-professionals", {
          latitude: coords.latitude,
          longitude: coords.longitude,
        });
        if (!Array.isArray(data?.professionals)) throw new Error("Invalid nearby response");
        if (!cancelled) setResults(data.professionals.filter((item) => item?.id && Number.isFinite(item.distanceKm)));
      } catch (requestError) {
        if (!cancelled) setError(requestError.response?.data?.message || "Could not load nearby professionals. Please try again.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }, (locationError) => {
      if (!cancelled) {
        setError(locationError.code === 1 ? "Location permission is blocked. Allow location access and try again, or use city search." : "Could not determine your location. Please try again or use city search.");
        setLoading(false);
      }
    }, { enableHighAccuracy: false, timeout: 15000, maximumAge: 60000 });
    return () => { cancelled = true; };
  }, [active, attempt]);

  return { nearbyResults: results, nearbyLoading: loading, nearbyError: error, retryNearby: () => setAttempt((value) => value + 1) };
}
