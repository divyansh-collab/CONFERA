import { Router } from "express";
import {
    createMeeting,
    getMeetingInfo,
    updateMeetingSettings
} from "../controllers/meeting.controller.js";
import { optionalAuth, requireAuth } from "../middlewares/auth.middleware.js";

const router = Router();

router.route("/").post(requireAuth, createMeeting);
router.route("/:code").get(optionalAuth, getMeetingInfo);
router.route("/:code/settings").patch(requireAuth, updateMeetingSettings);

export default router;
