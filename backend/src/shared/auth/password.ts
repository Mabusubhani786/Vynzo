import bcrypt from "bcryptjs";
import { getEnv } from "../../config/env.ts";

export const isPasswordHashed = (value: string): boolean =>
  /^\$2[aby]\$\d{2}\$/.test(value);

export const hashPassword = async (plainPassword: string): Promise<string> =>
  bcrypt.hash(plainPassword, getEnv().BCRYPT_SALT_ROUNDS);

export const verifyPassword = async (
  plainPassword: string,
  hashedPassword: string,
): Promise<boolean> => {
  if (!isPasswordHashed(hashedPassword)) return false;
  return bcrypt.compare(plainPassword, hashedPassword);
};
