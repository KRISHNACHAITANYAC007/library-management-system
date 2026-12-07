import mongoose from "mongoose";
import dotenv from "dotenv";
import { auditInventory } from "../src/services/inventoryAudit.service.js";
dotenv.config();
if (!process.env.MONGODB_URI) throw new Error("MONGODB_URI is required");
try {
    await mongoose.connect(process.env.MONGODB_URI, { autoIndex: false, autoCreate: false });
    const issues = await auditInventory();
    console.log(JSON.stringify({ count: issues.length, issues }, null, 2));
    if (issues.length) process.exitCode = 2;
} finally {
    await mongoose.disconnect();
}
