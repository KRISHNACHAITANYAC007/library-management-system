import dotenv from "dotenv";
import mongoose from "mongoose";
import connectDB from "./db/index.js";
import { app } from "./app.js";
import { validateRuntime } from "./config/runtime.js";

dotenv.config();
try {
    const { port } = validateRuntime();
    await connectDB();
    const server = app.listen(port, () => console.log("Server listening on port " + port));
    server.on("error", error => { console.error("Server startup failed:", error.code || error.name); process.exit(1); });
    let stopping = false;
    const shutdown = () => {
        if (stopping) return;
        stopping = true;
        const deadline = setTimeout(() => process.exit(1), 10000).unref();
        server.close(async () => {
            try { await mongoose.disconnect(); clearTimeout(deadline); process.exit(0); }
            catch { process.exit(1); }
        });
    };
    process.on("SIGTERM", shutdown);
    process.on("SIGINT", shutdown);
} catch (error) {
    console.error("Startup failed:", error.message);
    process.exit(1);
}
