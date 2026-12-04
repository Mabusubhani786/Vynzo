import { z } from "zod";

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().min(1).max(65535).default(4000),
  API_BIND_ADDRESS: z.union([z.ipv4(), z.ipv6()]).default("127.0.0.1"),
  FRONTEND_ORIGIN: z.string().min(1).default("http://localhost:5173"),
  JWT_SECRET: z.string().min(16, "JWT_SECRET must be at least 16 characters"),
  JWT_ACCESS_EXPIRES_IN_SECONDS: z.coerce.number().int().positive().default(7200),
  JWT_REFRESH_EXPIRES_IN_SECONDS: z.coerce.number().int().positive().default(604800),
  INVITATION_TTL_SECONDS: z.coerce.number().int().positive().default(172800),
  INVITATION_DELIVERY: z.enum(["email", "link"]).default("email"),
  SMTP_HOST: z.string().min(1).default("smtp.gmail.com"),
  SMTP_PORT: z.coerce.number().int().positive().default(465),
  SMTP_USER: z.string().email().optional(),
  SMTP_PASSWORD: z.string().optional(),
  EMAIL_FROM: z.string().min(1).optional(),
  BCRYPT_SALT_ROUNDS: z.coerce.number().int().min(4).max(15).default(12),
  COOKIE_SECURE: z.enum(["true", "false"]).optional(),
  LOG_LEVEL: z.string().default("info"),
  RATE_LIMIT_MAX: z.coerce.number().int().positive().default(10),
  WEBHOOK_ALLOWED_ORIGINS: z.string().default(""),
});

export type Env = z.infer<typeof envSchema>;

let cachedEnv: Env | undefined;

/** Validated once at startup; reports field names only, never values. */
export const getEnv = (): Env => {
  if (!cachedEnv) {
    const parsed = envSchema.safeParse(process.env);
    if (!parsed.success) {
      const fields = parsed.error.issues
        .map((issue) => issue.path.join("."))
        .join(", ");
      throw new Error(`Invalid environment configuration: ${fields}`);
    }
    cachedEnv = parsed.data;
  }
  return cachedEnv;
};
