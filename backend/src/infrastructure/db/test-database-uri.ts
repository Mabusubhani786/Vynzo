import mongoose from "mongoose";

export function testDatabaseUri(uri: string, name: string): string {
  const source = new mongoose.mongo.MongoClient(uri).options.credentials?.source;
  // Preserve multi-host seed lists and the original URI's implicit authentication database.
  const [connection, ...options] = uri.split("?");
  const target = connection!.replace(/^(mongodb(?:\+srv)?:\/\/[^/]+)(?:\/.*)?$/, `$1/${name}`);
  const query = new URLSearchParams(options.join("?"));
  if (source && ![...query.keys()].some((key) => key.toLowerCase() === "authsource")) {
    query.set("authSource", source);
  }
  return `${target}?${query}`;
}
