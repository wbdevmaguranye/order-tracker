import { http } from './http';
import type { PostcodePlace } from './types';

// The town and country a whole UK postcode is in, from postcodes.io through the API. A 404 says the
// postcode wasn't found (or when it stopped being used); a 502, that postcodes.io didn't answer.
export async function lookUpPostcode(postcode: string, signal?: AbortSignal) {
  const { data } = await http.get<PostcodePlace>(`/postcodes/${encodeURIComponent(postcode)}`, { signal });
  return data;
}
