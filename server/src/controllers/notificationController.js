
const mongoose = require("mongoose");
const Notification = require("../models/Notification");

// GET LOGGED-IN USER'S NOTIFICATIONS
const getMyNotifications = async (req, res) => {
    try {
        const page = req.query.page === undefined
    ? 1
    : Number(req.query.page);

const limit = req.query.limit === undefined
    ? 20
    : Number(req.query.limit);

        if (
            !Number.isInteger(page) ||
            !Number.isInteger(limit) ||
            page < 1 ||
            limit < 1 ||
            limit > 100
        ) {
            return res.status(400).json({
                success: false,
                message: "Page must be positive and limit must be between 1 and 100"
            });
        }

        const skip = (page - 1) * limit;

        const [notifications, totalNotifications, unreadCount] =
            await Promise.all([
                Notification.find({
                    recipient: req.user.id
                })
                    .populate("relatedBooking", "status scheduledAt")
                    .sort({ createdAt: -1, _id: -1 })
                    .skip(skip)
                    .limit(limit),

                Notification.countDocuments({
                    recipient: req.user.id
                }),

                Notification.countDocuments({
                    recipient: req.user.id,
                    isRead: false
                })
            ]);

        return res.status(200).json({
            success: true,
            page,
            limit,
            totalNotifications,
            totalPages: Math.ceil(totalNotifications / limit),
            count: notifications.length,
            unreadCount,
            notifications
        });

    } catch (error) {
        console.error("Get Notifications Error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to fetch notifications"
        });
    }
};

// MARK ONE NOTIFICATION AS READ
const markNotificationAsRead = async (req, res) => {
    try {
        const { notificationId } = req.params;

        if (!mongoose.isValidObjectId(notificationId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid notification ID"
            });
        }

        const notification = await Notification.findOneAndUpdate(
            {
                _id: notificationId,
                recipient: req.user.id
            },
            {
                $set: { isRead: true }
            },
            {
                returnDocument: "after",
                runValidators: true
            }
        );

        if (!notification) {
            return res.status(404).json({
                success: false,
                message: "Notification not found"
            });
        }

        return res.status(200).json({
            success: true,
            message: "Notification marked as read",
            notification
        });

    } catch (error) {
        console.error("Mark Notification Error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to update notification"
        });
    }
};

// MARK ALL NOTIFICATIONS AS READ
const markAllNotificationsAsRead = async (req, res) => {
    try {
        const result = await Notification.updateMany(
            {
                recipient: req.user.id,
                isRead: false
            },
            {
                $set: { isRead: true }
            }
        );

        return res.status(200).json({
            success: true,
            message: "All notifications marked as read",
            modifiedCount: result.modifiedCount
        });

    } catch (error) {
        console.error("Mark All Notifications Error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to update notifications"
        });
    }
};

module.exports = {
    getMyNotifications,
    markNotificationAsRead,
    markAllNotificationsAsRead
};
