import express from "express";
import { verifyWebhook, receiveWebhook } from "../controllers/chat-controller.js";
export const router = express.Router();

router.get('/', verifyWebhook);

router.post('/', receiveWebhook);

// export default router;