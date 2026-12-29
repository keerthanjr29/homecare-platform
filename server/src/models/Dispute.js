const mongoose = require("mongoose");

const disputeSchema = new mongoose.Schema(
    {
        booking: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Booking",
            required: true,
            unique: true
        },
        customer: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true
        },
        professional: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Professional",
            required: true
        },
        reason: {
            type: String,
            required: true,
            enum: [
                "poor_service",
                "incomplete_service",
                "professional_behavior",
                "damage",
                "billing_issue",
                "other"
            ]
        },
        description: {
            type: String,
            required: true,
            trim: true,
            maxlength: 1000
        },
        professionalResponse: {
            type: String,
            trim: true,
            maxlength: 1000,
            default: ""
        },
        status: {
            type: String,
            enum: ["open", "under_review", "resolved", "rejected"],
            default: "open"
        },
        resolutionNote: {
            type: String,
            trim: true,
            maxlength: 1000,
            default: ""
        },
        refundAmount: {
            type: Number,
            min: 0,
            default: 0
        },
        refundStatus: {
            type: String,
            enum: ["not_applicable", "processed"],
            default: "not_applicable"
        },
        reviewedBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            default: null
        },
        reviewedAt: {
            type: Date,
            default: null
        }
    },
    { timestamps: true }
);

module.exports = mongoose.model("Dispute", disputeSchema);