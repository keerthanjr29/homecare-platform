
const express = require("express");
const router = express.Router();

const {
    getMyNotifications,
    markNotificationAsRead,
    markAllNotificationsAsRead
} = require("../controllers/notificationController");

const {
    protect
} = require("../middleware/authMiddleware");

router.use(protect);

router.get("/my", getMyNotifications);

router.patch("/mark-all-read", markAllNotificationsAsRead);

router.patch("/:notificationId/read", markNotificationAsRead);

module.exports = router;
