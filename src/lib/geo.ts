export type Coords = { lat: number; lng: number };

/** Asks the browser for the current position once, falling back to coarse accuracy if high accuracy times out. */
export function getPosition(): Promise<Coords> {
  return new Promise((resolve, reject) => {
    if (typeof navigator === "undefined" || !("geolocation" in navigator)) { reject(new Error("unavailable")); return; }
    const fail = (e: GeolocationPositionError) => reject(new Error(e.code === e.PERMISSION_DENIED ? "denied" : "unavailable"));
    const onSuccess = (p: GeolocationPosition) => resolve({ lat: p.coords.latitude, lng: p.coords.longitude });
    try {
      navigator.geolocation.getCurrentPosition(
        onSuccess,
        (e) => {
          if (e.code === e.PERMISSION_DENIED) { fail(e); return; }
          navigator.geolocation.getCurrentPosition(onSuccess, fail, { enableHighAccuracy: false, timeout: 10_000, maximumAge: 60_000 });
        },
        { enableHighAccuracy: true, timeout: 8_000, maximumAge: 30_000 },
      );
    } catch {
      reject(new Error("unavailable"));
    }
  });
}

/** The address sent with an order: a shared GPS position replaces a missing or too-short typed address. */
export function deliveryAddress(typed: string, coords: Coords | null, gpsLabel: string): string {
  const address = typed.trim();
  if (address.length >= 5 || !coords) return address;
  return address ? `${address} · ${gpsLabel}` : gpsLabel;
}

/** Google Maps chooses the driver's current starting point; only the destination is shared. */
export function googleMapsDirections(coords: Coords): string {
  return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(coordinateText(coords))}&travelmode=driving`;
}

export function coordinateText(coords: Coords): string {
  return `${coords.lat},${coords.lng}`;
}

export async function copyCoordinates(coords: Coords): Promise<void> {
  await navigator.clipboard.writeText(coordinateText(coords));
}
