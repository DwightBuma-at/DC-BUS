import { describe, expect, it } from "vitest";
import { fleet, positionsAt, SERVICE_WINDOWS, tripsFor } from "../services/timetable.js";
import { loadRoutesFile, loadStopsData } from "../services/transitData.js";

describe("timetable", () => {
  it("gives every route trips in both services, inside service hours", () => {
    for (const direction of ["AM", "PM"] as const) {
      const trips = tripsFor(direction);
      expect(new Set(trips.map((t) => t.route_code)).size).toBe(loadRoutesFile().routes.length);
      for (const trip of trips) {
        expect(trip.depart_min).toBeGreaterThanOrEqual(SERVICE_WINDOWS[direction].start);
        expect(trip.end_min).toBeLessThanOrEqual(SERVICE_WINDOWS[direction].end);
      }
    }
  });

  it("never asks a bus to run more than three trips or overlap itself", () => {
    for (const direction of ["AM", "PM"] as const) {
      for (const { busNumber } of fleet()) {
        const own = tripsFor(direction).filter((t) => t.bus_number === busNumber);
        expect(own.length).toBeLessThanOrEqual(3);
        own.slice(1).forEach((t, i) => expect(t.depart_min).toBeGreaterThan(own[i].end_min));
      }
    }
  });

  it("visits stops in order", () => {
    for (const trip of [...tripsFor("AM"), ...tripsFor("PM")]) {
      trip.stops.slice(1).forEach((s, i) => expect(s.arrive_min).toBeGreaterThan(trip.stops[i].arrive_min));
    }
  });

  it("puts the bus at the stop at the time the timetable says", () => {
    const stops = new Map(loadStopsData().map((s) => [s.code, s]));
    for (const trip of [...tripsFor("AM"), ...tripsFor("PM")]) {
      for (const { stop_code, arrive_min } of trip.stops) {
        const bus = positionsAt(arrive_min + 0.1).find((b) => b.bus_number === trip.bus_number);
        const stop = stops.get(stop_code)!;
        const metres = Math.hypot((bus!.lat - stop.lat!) * 110_574, (bus!.lng - stop.lng!) * 110_470);
        expect(metres, `${trip.route_code} ${trip.direction} ${stop.name}`).toBeLessThan(200);
      }
    }
  });

  it("has no buses on the road outside service hours", () => {
    for (const hour of [0, 5.9, 10.1, 12, 15.9, 21.1]) expect(positionsAt(hour * 60)).toEqual([]);
  });
});
