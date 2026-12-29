export type Coords = { lat: number; lng: number };

/** Asks the browser for the current position once. Rejects with "denied" or "unavailable". */
export function getPosition(): Promise<Coords> {
  return new Promise((resolve, reject) => {
    if (typeof navigator === "undefined" || !("geolocation" in navigator)) { reject(new Error("unavailable")); return; }
    navigator.geolocation.getCurrentPosition(
      (p) => resolve({ lat: p.coords.latitude, lng: p.coords.longitude }),
      (e) => reject(new Error(e.code === e.PERMISSION_DENIED ? "denied" : "unavailable")),
      { enableHighAccuracy: true, timeout: 15_000, maximumAge: 0 },
    );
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
