import { Router } from "express";
import {
    askMeetingAi,
    getAiStatus,
    getMeetingNotes,
    summarizeMeeting
} from "../controllers/ai.controller.js";
import { requireAuth } from "../middlewares/auth.middleware.js";

const router = Router();

router.route("/status").get(getAiStatus);
router.route("/meetings/:code/notes").get(requireAuth, getMeetingNotes);
router.route("/meetings/:code/summarize").post(requireAuth, summarizeMeeting);
router.route("/meetings/:code/ask").post(requireAuth, askMeetingAi);

export default router;
