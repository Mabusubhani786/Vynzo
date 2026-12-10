import mongoose from "mongoose";
import { getPrisma } from "./prisma.ts";

export async function isDbConnected(): Promise<boolean> {
  if (mongoose.connection.readyState !== 1) return false;
  try {
    await getPrisma().$runCommandRaw({ ping: 1 });
    return true;
  } catch {
    return false;
  }
}
