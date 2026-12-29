
const Notification = require("../models/Notification");

const createNotification = async ({
    recipient,
    title,
    message,
    type = "general",
    relatedBooking = null
}) => {
    try {
        if (!recipient) {
            console.error("Notification skipped: recipient is missing");
            return null;
        }

        return await Notification.create({
            recipient,
            title,
            message,
            type,
            relatedBooking
        });

    } catch (error) {
        // Notification failure should not interrupt the main operation.
        console.error("Create Notification Error:", error.message);
        return null;
    }
};

module.exports = createNotification;
