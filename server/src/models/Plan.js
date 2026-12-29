
const mongoose = require("mongoose");

const allowanceSchema = {
    cleaning: { type: Number, default: 0, min: -1, validate: Number.isInteger },
    plumbing: { type: Number, default: 0, min: -1, validate: Number.isInteger },
    electrical: { type: Number, default: 0, min: -1, validate: Number.isInteger },
    acServicing: { type: Number, default: 0, min: -1, validate: Number.isInteger },
    applianceServicing: { type: Number, default: 0, min: -1, validate: Number.isInteger }
};

const planSchema = new mongoose.Schema(
    {
        name: {
            type: String,
            enum: ["basic", "standard", "premium"],
            required: true,
            unique: true,
            trim: true,
            lowercase: true
        },

        description: {
            type: String,
            required: true,
            trim: true,
            minlength: 5,
            maxlength: 1000
        },

        price: {
            type: Number,
            required: true,
            min: 0,
            validate: {
                validator: value => Number.isFinite(value),
                message: "Price must be a valid finite number"
            }
        },

        durationDays: {
            type: Number,
            required: true,
            min: 1,
            validate: {
                validator: Number.isInteger,
                message: "Duration must be a whole number"
            }
        },

        features: {
            type: [{
                type: String,
                trim: true,
                minlength: 1,
                maxlength: 200
            }],
            required: true,
            validate: {
                validator: value => Array.isArray(value) && value.length > 0,
                message: "At least one plan feature is required"
            }
        },

        serviceAllowances: {
            type: allowanceSchema,
            default: () => ({})
        },

        emergencyDiscount: {
            type: Number,
            default: 0,
            min: 0,
            max: 100,
            validate: {
                validator: Number.isFinite,
                message: "Emergency discount must be a valid number"
            }
        },

        prioritySupport: {
            type: Boolean,
            default: false
        },

        dedicatedManager: {
            type: Boolean,
            default: false
        },

        isActive: {
            type: Boolean,
            default: true
        }
    },
    {
        timestamps: true
    }
);

module.exports = mongoose.model("Plan", planSchema);
