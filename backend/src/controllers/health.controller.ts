import mongoose from "mongoose";

export const healthCheckHandler = async () => {
  const db = mongoose.connection.db;
  if (!db) throw new Error("MongoDB connection unavailable");
  const collections = await db.listCollections().toArray();

  const tables = collections.map((collection) => ({
    name: collection.name,
    type: collection.type || "collection",
  }));

  return {
    health: "ok",
    timestamp: new Date().toISOString(),
    uptimeSeconds: Math.round(process.uptime()),
    tableCount: tables.length,
    tables,
  };
};

export default { healthCheckHandler };
