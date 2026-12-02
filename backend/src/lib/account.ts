// Deleted accounts. A deleted user's sign-in token stays valid until it expires (up to an hour), and API calls with it would
// recreate their profile. Deleting an account leaves a small marker (it expires by itself) that those calls check.
import { expiresIn, get, put } from "./db";
import { HttpError } from "./http";
const MARKER_SECONDS = 2 * 86_400; // longer than any token lives

export const markDeleted = (sub: string) => put({ pk: "DELETED", sk: sub, at: new Date().toISOString(), ttl: expiresIn(MARKER_SECONDS) });
export async function assertActive(sub: string) {
  if (await get("DELETED", sub)) throw new HttpError(401, "This account was deleted");
}
