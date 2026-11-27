import mongoose from "mongoose";
import connectDB from "../src/infrastructure/db/dbConfig.ts";
import { User } from "../src/schemas/collections/user.schema.ts";

const main = async (): Promise<void> => {
  const apply = process.argv.includes("--apply");
  await connectDB();
  try {
    const legacy = (await User.find({ role_codes: { $exists: true } }).lean().exec()) as Array<{
      user_id: string;
      role_codes?: string[];
      role_code?: string;
    }>;
    const missing = await User.countDocuments({ role_code: { $exists: false } }).exec();

    if (apply) {
      const collection = mongoose.connection.db!.collection("user");
      for (const doc of legacy) {
        const roleCode = doc.role_code ?? doc.role_codes?.[0] ?? "EMPLOYEE";
        await collection.updateOne(
          { user_id: doc.user_id },
          { $set: { role_code: roleCode }, $unset: { role_codes: "" } },
        );
      }
      await collection.updateMany(
        { role_code: { $exists: false } },
        { $set: { role_code: "EMPLOYEE" } },
      );
    }

    console.log(
      JSON.stringify(
        {
          mode: apply ? "apply" : "dry-run",
          legacy_documents: legacy.length,
          missing_role_code: missing,
        },
        null,
        2,
      ),
    );
  } finally {
    await mongoose.disconnect();
  }
};

void main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
