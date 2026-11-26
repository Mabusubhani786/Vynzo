import mongoose from "mongoose";
import connectDB from "../src/infrastructure/db/dbConfig.ts";
import { resolveRole } from "../src/modules/identity/mongo.repository.ts";
import User from "../src/modules/identity/user.model.ts";

const main = async (): Promise<void> => {
  await connectDB();
  try {
    const users = await User.find({}).select("role_id role_codes").lean().exec();
    let updated = 0;
    for (const user of users) {
      const role = await resolveRole(user.role_id, user.role_codes);
      await User.updateOne(
        { _id: user._id },
        { $set: { role_id: role.role_id, role_name: role.role_name } },
      );
      updated += 1;
    }
    console.log(JSON.stringify({ scanned: users.length, updated }));
  } finally {
    await mongoose.disconnect();
  }
};

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.name : "Unknown");
  process.exit(1);
});
