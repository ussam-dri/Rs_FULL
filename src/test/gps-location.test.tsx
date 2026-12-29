import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useGpsLocation } from "@/lib/useGpsLocation";
import { coordinateText, copyCoordinates, googleMapsDirections } from "@/lib/geo";

afterEach(() => { cleanup(); vi.restoreAllMocks(); });
const here = { lat: 30.3830625, lng: -9.5674375 };

function geolocation(denied = false) {
  const getCurrentPosition = vi.fn((success: PositionCallback, error?: PositionErrorCallback | null) => {
    if (denied) error?.({ code: 1, PERMISSION_DENIED: 1 } as GeolocationPositionError);
    else success({ coords: { latitude: here.lat, longitude: here.lng } } as GeolocationPosition);
  });
  Object.defineProperty(navigator, "geolocation", { configurable: true, value: { getCurrentPosition } });
  return getCurrentPosition;
}

describe("GPS page access", () => {
  it("automatically requests location when the GPS page becomes active", async () => {
    const request = geolocation();
    const { result, rerender } = renderHook(({ enabled }) => useGpsLocation(enabled), { initialProps: { enabled: false } });
    expect(request).not.toHaveBeenCalled();
    rerender({ enabled: true });
    await waitFor(() => expect(result.current.coords).toEqual(here));
    expect(request).toHaveBeenCalledTimes(1);
    rerender({ enabled: false });
    rerender({ enabled: true });
    await waitFor(() => expect(result.current.locating).toBe(false));
    expect(request).toHaveBeenCalledTimes(1);
  });
  it("respects denied access without repeatedly prompting and allows a manual retry", async () => {
    const request = geolocation(true);
    const { result } = renderHook(() => useGpsLocation(true));
    await waitFor(() => expect(result.current.error).toBe("denied"));
    expect(result.current.coords).toBeNull();
    expect(request).toHaveBeenCalledTimes(1);
    geolocation();
    await act(() => result.current.locate());
    expect(result.current.coords).toEqual(here);
  });
});

describe("customer destination", () => {
  it("opens Google Maps driving directions for the exact customer coordinates", () => {
    const url = new URL(googleMapsDirections(here));
    expect(url.origin + url.pathname).toBe("https://www.google.com/maps/dir/");
    expect(url.searchParams.get("api")).toBe("1");
    expect(url.searchParams.get("destination")).toBe("30.3830625,-9.5674375");
    expect(url.searchParams.get("travelmode")).toBe("driving");
  });
  it("copies latitude then longitude without losing precision", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText } });
    await copyCoordinates(here);
    expect(writeText).toHaveBeenCalledWith(coordinateText(here));
    expect(coordinateText({ lat: 0, lng: 0 })).toBe("0,0");
  });
});
