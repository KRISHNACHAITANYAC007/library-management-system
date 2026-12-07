import { Router } from "express";
import { searchUsers } from "../controllers/search.controller.js";
import { changeAccountStatus } from "../controllers/accountStatus.controller.js";
import { editOwnProfile, editMemberProfile } from "../controllers/profile.controller.js";
import { requestPasswordReset, resetPassword } from "../controllers/passwordRecovery.controller.js";
import {
    registerUser,
    loginUser,
    logoutUser,
    refreshToken,
    changeCurrentPassword,
    getAllUsers,
    addUser,
    removeUser
} from "../controllers/user.controller.js";

import { verifyJWT } from "../middlewares/auth.middleware.js";
import { verifyAdmin } from "../middlewares/admin.middleware.js";
import { authRateLimit } from "../middlewares/authRateLimit.middleware.js";

const router = Router();
router.get("/search",verifyJWT,verifyAdmin,searchUsers);
router.get("/me", verifyJWT, (req, res) => {
    const { _id, fullName, username, email, role } = req.user;
    res.set("Cache-Control", "no-store");
    res.json({ statusCode: 200, success: true, data: { _id, fullName, username, email, role }, message: "Current user" });
});

router.patch("/me", verifyJWT, editOwnProfile);
router.patch("/update/:id", verifyJWT, verifyAdmin, editMemberProfile);
router.patch("/status/:id", verifyJWT, verifyAdmin, changeAccountStatus);

router.route("/register").post(authRateLimit(), registerUser);
router.route("/login").post(authRateLimit(), loginUser);
router.route("/refresh-token").post(authRateLimit(), refreshToken);
router.post("/forgot-password", authRateLimit({limit: 5}), requestPasswordReset);
router.post("/reset-password", authRateLimit({limit: 12}), resetPassword);

router.route("/logout").post(verifyJWT, logoutUser);
router.route("/all-users").get(verifyJWT, verifyAdmin,getAllUsers);

router.route("/add").post(verifyJWT, verifyAdmin, addUser);
router.route("/remove/:id").delete(verifyJWT, verifyAdmin, removeUser);

router.route("/change-password").patch(
    verifyJWT,
    changeCurrentPassword
);

export default router;