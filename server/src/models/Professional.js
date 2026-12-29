
const mongoose = require("mongoose");

const professionalSchema = new mongoose.Schema(
    {
        user: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true,
            unique: true
        },

        serviceCategories: {
            type: [String],
            enum: [
                "cleaning",
                "plumbing",
                "electrical",
                "ac-repair",
                "appliance-repair"
            ],
            required: true
        },

        experience: {
            type: Number,
            required: true,
            min: 0
        },

        address: {
            type: String,
            required: true,
            trim: true
        },

        city: {
            type: String,
            required: true,
            trim: true
        },

        documents: [
            {
                documentType: {
                    type: String,
                    enum: [
                        "aadhaar",
                        "pan",
                        "driving-license",
                        "other"
                    ],
                    required: true
                },

                documentNumber: {
                    type: String,
                    required: true
                },

                documentUrl: {
                    type: String,
                    default: ""
                }
            }
        ],

        verificationStatus: {
            type: String,
            enum: ["pending", "approved", "rejected"],
            default: "pending"
        },

        rejectionReason: {
            type: String,
            default: ""
        },

        reviewedBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            default: null
        },

        reviewedAt: {
            type: Date,
            default: null
        },

        isAvailable: {
            type: Boolean,
            default: true
        }
    },
    {
        timestamps: true
    }
);

const Professional = mongoose.model(
    "Professional",
    professionalSchema
);

module.exports = Professional;
