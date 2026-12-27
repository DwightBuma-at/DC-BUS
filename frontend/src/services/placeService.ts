import axios from "axios";

type Address = Partial<Record<string, string>>;

const first = (address: Address, keys: string[]) => keys.map((key) => address[key]).find(Boolean);

/** "San Lorenzo, Makati" at home, "Marunouchi, Chiyoda, Japan" abroad. */
export function placeLabel(address: Address): string | null {
  const area = first(address, ["suburb", "quarter", "village", "neighbourhood", "hamlet", "city_district"]);
  const city = first(address, ["city", "town", "municipality", "county", "state_district", "state", "region"]);
  const country = address.country_code === "ph" ? undefined : address.country;
  const parts = [area, city, country].filter((part, i, all) => part && all.indexOf(part) === i);
  return parts.length > 0 ? parts.join(", ") : null;
}

/**
 * Asks OpenStreetMap what a place is called. The free service allows one request per second for the
 * whole site, so ask rarely and keep the answer.
 */
export async function getPlaceName(lat: number, lng: number, accuracy: number): Promise<string | null> {
  const { data } = await axios.get<{ address?: Address }>("https://nominatim.openstreetmap.org/reverse", {
    params: {
      format: "jsonv2",
      // About 100 m, enough to name the area without sending the exact spot.
      lat: lat.toFixed(3),
      lon: lng.toFixed(3),
      // A rough reading can name the city, but not the neighbourhood.
      zoom: accuracy > 3000 ? 10 : 14,
      "accept-language": "en",
    },
    timeout: 10_000,
  });
  return data.address ? placeLabel(data.address) : null;
}
