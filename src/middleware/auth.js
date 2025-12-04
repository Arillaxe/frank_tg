import { isUserAllowed } from "../database/repositories/userRepository.js";
import { config } from "../config/index.js";

export function isAdminByUsername(username) {
  return config.admin.username && username === config.admin.username;
}

export async function checkAccess(userId, username) {
  return (
    (await isUserAllowed(userId, username)) || isAdminByUsername(username)
  );
}

