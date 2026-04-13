import { loadUserData } from "./store.js";
import { getRegisteredEmails } from "./student-registry.js";

/**
 * @returns {{ email: string, data: ReturnType<typeof loadUserData> }[]}
 */
export function getAllStudents() {
  return getRegisteredEmails().map((email) => ({
    email,
    data: loadUserData(email),
  }));
}
