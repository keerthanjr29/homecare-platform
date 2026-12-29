
const mongoose = require("mongoose");

const reviewSchema = new mongoose.Schema(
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

        rating: {
            type: Number,
            required: true,
            min: 1,
            max: 5,
            validate: {
                validator: Number.isInteger,
                message: "Rating must be a whole number"
            }
        },

        comment: {
            type: String,
            trim: true,
            maxlength: 500,
            default: "",
            validate: {
                validator: value => value === "" || value.trim().length > 0,
                message: "Comment cannot contain only whitespace"
            }
        }
    },
    { timestamps: true }
);

reviewSchema.index({ professional: 1, createdAt: -1 });

module.exports = mongoose.model("Review", reviewSchema);
