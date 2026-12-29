
const mongoose = require("mongoose");

const notificationSchema = new mongoose.Schema(
    {
        recipient: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true
        },
        title: {
            type: String,
            required: true,
            trim: true,
            maxlength: 100
        },
        message: {
            type: String,
            required: true,
            trim: true,
            maxlength: 500
        },
        type: {
            type: String,
            enum: [
                "booking_created",
                "booking_assigned",
                "booking_accepted",
                "booking_rejected",
                "booking_completed",
                "booking_cancelled",
                "subscription_purchased",
                "subscription_expiring",
                "general"
            ],
            default: "general"
        },
        relatedBooking: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Booking",
            default: null
        },
        isRead: {
            type: Boolean,
            default: false
        }
    },
    { timestamps: true }
);

notificationSchema.index({ recipient: 1, createdAt: -1 });

module.exports = mongoose.model("Notification", notificationSchema);
