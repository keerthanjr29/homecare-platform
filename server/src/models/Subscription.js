
const mongoose = require("mongoose");

const isInteger = value => Number.isInteger(value);

const subscriptionSchema = new mongoose.Schema(
    {
        customer: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true
        },

        plan: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Plan",
            required: true
        },

        planName: {
            type: String,
            required: true,
            trim: true
        },

        amountPaid: {
            type: Number,
            required: true,
            min: 0
        },

        durationDays: {
            type: Number,
            required: true,
            min: 1,
            validate: {
                validator: isInteger,
                message: "Duration must be a whole number"
            }
        },

        startDate: {
            type: Date,
            required: true
        },

        endDate: {
            type: Date,
            required: true,
            validate: {
                validator: function(value) {
                    return value > this.startDate;
                },
                message: "End date must be after start date"
            }
        },

        status: {
            type: String,
            enum: ["active", "expired", "cancelled"],
            default: "active"
        },

        renewalReminderSentAt: {
            type: Date,
            default: null
        },

        serviceAllowances: {
            cleaning: { type: Number, default: 0, min: -1, validate: isInteger },
            plumbing: { type: Number, default: 0, min: -1, validate: isInteger },
            electrical: { type: Number, default: 0, min: -1, validate: isInteger },
            acServicing: { type: Number, default: 0, min: -1, validate: isInteger },
            applianceServicing: { type: Number, default: 0, min: -1, validate: isInteger }
        },

        benefitsUsed: {
            cleaning: { type: Number, default: 0, min: 0, validate: isInteger },
            plumbing: { type: Number, default: 0, min: 0, validate: isInteger },
            electrical: { type: Number, default: 0, min: 0, validate: isInteger },
            acServicing: { type: Number, default: 0, min: 0, validate: isInteger },
            applianceServicing: { type: Number, default: 0, min: 0, validate: isInteger }
        }
    },
    { timestamps: true }
);

// Existing query index
subscriptionSchema.index({
    customer: 1,
    status: 1,
    startDate: 1,
    endDate: 1
});

// Prevent multiple active subscriptions for one customer
subscriptionSchema.index(
    { customer: 1 },
    {
        unique: true,
        partialFilterExpression: { status: "active" },
        name: "one_active_subscription_per_customer"
    }
);

module.exports = mongoose.model("Subscription", subscriptionSchema);
