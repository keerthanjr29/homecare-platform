
const mongoose = require("mongoose");

const bookingSchema = new mongoose.Schema(
    {
        customer: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true
        },

        service: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Service",
            required: true
        },

        servicePrice: {
            type: Number,
            required: true,
            min: 0
        },

        // Snapshot of the service duration at booking creation.
        // Optional to remain compatible with existing bookings.
        serviceDuration: {
            type: Number,
            min: 1,
            validate: {
                validator: (value) =>
                    value === undefined || Number.isInteger(value),
                message: "Service duration must be a whole number"
            }
        },

        subscription: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Subscription",
            required: true
        },

        professional: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Professional",
            default: null
        },

        scheduledAt: {
            type: Date,
            required: true
        },

        address: {
            type: String,
            required: true,
            trim: true
        },

        notes: {
            type: String,
            default: "",
            trim: true,
            maxlength: 1000
        },

        benefitKey: {
            type: String,
            enum: [
                "cleaning",
                "plumbing",
                "electrical",
                "acServicing",
                "applianceServicing"
            ],
            required: true
        },

        status: {
            type: String,
            enum: [
                "pending",
                "assigned",
                "accepted",
                "rejected",
                "completed",
                "cancelled"
            ],
            default: "pending"
        },

        cancellationReason: {
            type: String,
            default: "",
            trim: true
        }
    },
    {
        timestamps: true
    }
);

bookingSchema.index({ customer: 1, createdAt: -1 });
bookingSchema.index({ professional: 1, scheduledAt: 1 });
bookingSchema.index({ status: 1, createdAt: -1 });

module.exports = mongoose.model("Booking", bookingSchema);
