export interface IndexedCollection {
  indexes(): Promise<Array<{ name?: string }>>;
  dropIndex(name: string): Promise<unknown>;
}

const LEGACY_ROLE_INDEX = "app_name_1_role_code_1";

export const dropLegacyRoleIndex = async (collection: IndexedCollection): Promise<boolean> => {
  const indexes = await collection.indexes();
  if (!indexes.some((index) => index.name === LEGACY_ROLE_INDEX)) return false;
  await collection.dropIndex(LEGACY_ROLE_INDEX);
  return true;
};
