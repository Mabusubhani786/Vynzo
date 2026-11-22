import mongoose from "mongoose";

export const isDbConnected = (): boolean => mongoose.connection.readyState === 1;
