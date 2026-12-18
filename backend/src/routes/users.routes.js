import { Router } from "express";
import {
    addToHistory,
    getCurrentUser,
    getUserHistory,
    login,
    logout,
    logoutAll,
    register
} from "../controllers/user.controller.js";
import { authRateLimiter, requireAuth } from "../middlewares/auth.middleware.js";

const router = Router();

router.route("/login").post(authRateLimiter, login);
router.route("/register").post(authRateLimiter, register);
router.route("/me").get(requireAuth, getCurrentUser);
router.route("/logout").post(requireAuth, logout);
router.route("/logout_all").post(requireAuth, logoutAll);
router.route("/add_to_activity").post(requireAuth, addToHistory);
router.route("/get_all_activity").get(requireAuth, getUserHistory);

export default router;
