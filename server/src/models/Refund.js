const mongoose = require("mongoose");

const refundSchema = new mongoose.Schema(
    {
        dispute: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Dispute",
            required: true,
            unique: true
        },
        booking: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Booking",
            required: true
        },
        customer: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true
        },
        amount: {
    type: Number,
    required: true,
    min: 0.01,
    validate: {
        validator: Number.isFinite,
        message: "Refund amount must be a finite number"
    }
},
        transactionId: {
            type: String,
            required: true,
            unique: true
        },
        status: {
            type: String,
            enum: ["processed"],
            default: "processed"
        },
        refundType: {
            type: String,
            default: "demo"
        },
        processedAt: {
            type: Date,
            default: Date.now
        }
    },
    { timestamps: true }
);

module.exports = mongoose.model("Refund", refundSchema);