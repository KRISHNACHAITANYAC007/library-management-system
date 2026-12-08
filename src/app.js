import express from "express"
import cookieParser from "cookie-parser"
import cors from "cors"
import dotenv from "dotenv"
import { fileURLToPath } from "node:url"
import path from "node:path"
import {requestLogging} from "./utils/logger.js"
import {live,ready} from "./services/health.service.js"
import { allowedOrigins, enforceBrowserOrigin } from "./config/runtime.js"

import userRouter from "./routers/user.routes.js"
import bookRouter from "./routers/book.routes.js"
import borrowRouter from "./routers/borrowRecord.routes.js"
import requestRouter from "./routers/request.routes.js"
import notificationRouter from "./routers/notification.routes.js"
import dashboardRouter from "./routers/dashboard.routes.js"
import { apiNotFound, errorHandler } from "./middlewares/error.middleware.js"

dotenv.config({
    path: "./.env", quiet: true
})

const app = express()
app.disable("x-powered-by")
app.use(requestLogging)
if (process.env.TRUST_PROXY === "1") app.set("trust proxy", 1)
app.use((req,res,next)=>{
    res.set({"X-Content-Type-Options":"nosniff","X-Frame-Options":"DENY","Referrer-Policy":"strict-origin-when-cross-origin"});
    if (process.env.NODE_ENV === "production") res.set("Strict-Transport-Security","max-age=31536000");
    next();
})

app.use(cors({
    origin: allowedOrigins(),
    credentials: true
}))

app.use(express.json({ limit: "16kb" }))
app.use(express.urlencoded({ extended: true, limit: "16kb" }))
// Keep public URLs stable while grouping frontend files by responsibility.
const publicDir = fileURLToPath(new URL("../public/", import.meta.url))
const assetsDir = path.join(publicDir, "assets")
const pageGroups = ["home","auth","admin","catalog","circulation","librarian","member"]

app.use("/assets", express.static(assetsDir))

// Old image URLs may be referenced by saved book records or bookmarks.
const legacyImages = new Map(Object.entries({
    "image.png": "background.svg",
    "image copy.png": "library-image-01.svg",
    "image copy 2.png": "library-gallery-03.svg",
    "image copy 9.png": "library-gallery-05.svg",
    "image copy 10.png": "library-gallery-06.svg",
    "image copy 15.png": "library-logo.svg",
    "image copy 16.png": "default-book-cover.svg",
    "image copy 17.png": "library-gallery-01.svg",
    "image copy 18.png": "library-gallery-04.svg",
    "lib_img_1.png": "library-gallery-02.svg",
    "image copy 3.png": "library-image-03.svg",
    "image copy 4.png": "library-image-04.svg",
    "image copy 5.png": "library-image-05.svg",
    "image copy 6.png": "library-image-06.svg",
    "image copy 7.png": "library-image-07.svg",
    "image copy 8.png": "library-image-08.svg",
    "image copy 11.png": "library-image-11.svg",
    "image copy 12.png": "library-image-12.svg",
    "image copy 13.png": "library-image-13.svg",
    "image copy 14.png": "library-image-14.svg",
    "nit-kkr-logo.jpeg": "campus-mark.svg"
}))
// Preserve canonical PNG URLs and legacy root URLs for existing records.
for (const filename of legacyImages.values()) {
    if (filename !== "campus-mark.svg") legacyImages.set(filename.replace(/\.svg$/, ".png"), filename)
}
app.use((req, res, next) => {
    if (req.method !== "GET" && req.method !== "HEAD") return next()
    let name
    try {
        name = decodeURIComponent(req.path.slice(1))
    } catch {
        return next()
    }
    if (name.startsWith("assets/images/")) name = name.slice("assets/images/".length)
    const filename = legacyImages.get(name)
    if (!filename) return next()
    return res.sendFile(filename, { root: path.join(assetsDir, "images") }, err => {
        if (err) next(err)
    })
})

app.use(["/forgot-password.html", "/reset-password.html"], (req,res,next) => {
    res.set({"Cache-Control":"no-store", "Referrer-Policy":"no-referrer"});
    next();
});

for (const group of pageGroups) {
    app.use(express.static(path.join(publicDir, "pages", group)))
}

// Backward compatibility for existing stylesheet, script and image URLs.
for (const group of ["css", "js", "images"]) {
    app.use(express.static(path.join(assetsDir, group)))
}
app.use(cookieParser())

app.get("/health/live",live)
app.get("/health/ready",ready)
app.use("/api", (req,res,next)=>{res.set("Cache-Control","no-store");next();}, enforceBrowserOrigin)
app.use("/api/users", userRouter)
app.use("/api/books", bookRouter)
app.use("/api/borrow", borrowRouter)
app.use("/api/request", requestRouter)
app.use("/api/notification", notificationRouter)
app.use("/api/dashboard", dashboardRouter)

app.use("/api", apiNotFound)
app.use(errorHandler)

export { app } 