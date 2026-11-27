/** Shared Mongoose options for every collection in this folder. */
export const collectionOptions = {
  timestamps: { createdAt: "created_date", updatedAt: "updated_date" },
  versionKey: false,
} as const;
