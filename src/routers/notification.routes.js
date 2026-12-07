import { verifyJWT } from "../middlewares/auth.middleware.js"
import { verifyLibrarian } from "../middlewares/librarian.middleware.js"
import { Router } from "express"
import { loadNotifications, markAsRead } from "../controllers/notification.controller.js"

const router = new Router()

router.route("/loadNotifications").get(verifyJWT, loadNotifications)

router.patch("/:id", verifyJWT, markAsRead)

export default router