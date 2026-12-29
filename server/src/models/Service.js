
const mongoose = require("mongoose");

const serviceSchema = new mongoose.Schema({
    name: {
        type: String,
        required: true,
        trim: true,
        minlength: 2,
        maxlength: 100
    },

    description: {
        type: String,
        required: true,
        trim: true,
        maxlength: 1000
    },

    category: {
        type: String,
        enum: [
            "cleaning",
            "plumbing",
            "electrical",
            "ac-repair",
            "appliance-repair"
        ],
        required: true
    },

    basePrice: {
        type: Number,
        required: true,
        min: 0,
        validate: {
            validator: Number.isFinite,
            message: "Base price must be a finite number"
        }
    },

    duration: {
        type: Number,
        required: true,
        min: 1,
        validate: [
            {
                validator: Number.isInteger,
                message: "Duration must be a whole number"
            },
            {
                validator: Number.isFinite,
                message: "Duration must be a finite number"
            }
        ]
    },

    isActive: {
        type: Boolean,
        default: true
    }
}, { timestamps: true });

module.exports = mongoose.model("Service", serviceSchema);
