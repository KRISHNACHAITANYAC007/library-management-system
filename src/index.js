import dotenv from "dotenv";
import mongoose from "mongoose";
import connectDB from "./db/index.js";
import { app } from "./app.js";
import { validateRuntime } from "./config/runtime.js";
import {writeLog} from "./utils/logger.js";
import {beginDrain} from "./services/health.service.js";
dotenv.config({quiet:true});
try {
    const { port } = validateRuntime();
    await connectDB();
    const server = app.listen(port, () => writeLog("server.started",{port}));
    server.on("error", () => {writeLog("server.startup_failed",{level:"error",reason:"listen_error"});process.exit(1);});
    let stopping = false;
    const shutdown = () => {
        if (stopping) return;
        stopping = true;
        beginDrain();
        writeLog("server.shutdown_started");
        const deadline = setTimeout(() => {writeLog("server.shutdown_failed",{level:"error",reason:"shutdown_timeout"});process.exit(1);},10000).unref();
        server.close(async () => {
            try { await mongoose.disconnect();clearTimeout(deadline);writeLog("server.shutdown_completed");process.exit(0); }
            catch {writeLog("server.shutdown_failed",{level:"error",reason:"shutdown_error"});process.exit(1);}
        });
    };
    process.on("SIGTERM", shutdown);
    process.on("SIGINT", shutdown);
} catch {
    writeLog("server.startup_failed",{level:"error",reason:"configuration_or_database"});
    process.exit(1);
}
