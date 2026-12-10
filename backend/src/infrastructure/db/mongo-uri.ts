import "dotenv/config";

export function mongoUriFromFields(): string | undefined {
  const { DB_USER, DB_PASSWORD, DB_HOST, DB_NAME, DB_OPTIONS } = process.env;
  if (!DB_USER || !DB_PASSWORD || !DB_HOST || !DB_NAME) return undefined;
  const options = DB_OPTIONS ? `?${DB_OPTIONS}` : "";
  return `mongodb+srv://${encodeURIComponent(DB_USER)}:${encodeURIComponent(DB_PASSWORD)}@${DB_HOST}/${DB_NAME}${options}`;
}

export function buildMongoUri(): string {
  const uri = process.env.MONGODB_URI || mongoUriFromFields() || process.env.DATABASE_URL;
  if (!uri) throw new Error("Configure MONGODB_URI, the DB_* variables, or DATABASE_URL");
  return uri;
}

export function prismaSetupUri(): string | undefined {
  return process.env.DATABASE_URL || process.env.MONGODB_URI || mongoUriFromFields();
}

export function mongoDatabaseName(uri: string): string {
  const database = /^mongodb(?:\+srv)?:\/\/[^/]+\/([^/?]+)(?:\?|$)/.exec(uri)?.[1];
  if (!database) throw new Error("Include a database name in the MongoDB URI");
  return decodeURIComponent(database);
}
