
const mongoose = require("mongoose");
const Review = require("../models/Review");
const Booking = require("../models/Booking");

// CUSTOMER CREATES A REVIEW
const createReview = async (req, res) => {
    try {
        const { rating, comment = "" } = req.body;
        const { bookingId } = req.params;

        if (!mongoose.Types.ObjectId.isValid(bookingId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid booking ID"
            });
        }

        if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
            return res.status(400).json({
                success: false,
                message: "Rating must be an integer between 1 and 5"
            });
        }

        if (typeof comment !== "string" || comment.length > 500) {
            return res.status(400).json({
                success: false,
                message: "Comment must be a string with a maximum of 500 characters"
            });
        }

        const booking = await Booking.findById(bookingId);

        if (!booking) {
            return res.status(404).json({
                success: false,
                message: "Booking not found"
            });
        }

        if (booking.customer.toString() !== req.user.id) {
            return res.status(403).json({
                success: false,
                message: "You can only review your own bookings"
            });
        }

        if (booking.status !== "completed") {
            return res.status(400).json({
                success: false,
                message: "You can only review completed bookings"
            });
        }

        if (!booking.professional) {
            return res.status(400).json({
                success: false,
                message: "No professional is assigned to this booking"
            });
        }

        const review = await Review.create({
            booking: booking._id,
            customer: booking.customer,
            professional: booking.professional,
            rating,
            comment: comment.trim()
        });

        return res.status(201).json({
            success: true,
            message: "Review submitted successfully",
            review
        });

    } catch (error) {
        if (error.code === 11000) {
            return res.status(409).json({
                success: false,
                message: "This booking has already been reviewed"
            });
        }

        console.error("Create Review Error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to submit review"
        });
    }
};

// GET REVIEWS FOR A PROFESSIONAL
const getProfessionalReviews = async (req, res) => {
    try {
        const { professionalId } = req.params;

        if (!mongoose.Types.ObjectId.isValid(professionalId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid professional ID"
            });
        }

        const reviews = await Review.find({
            professional: professionalId
        })
            .populate("customer", "name")
            .populate("booking", "scheduledAt")
            .sort({ createdAt: -1 });

        const totalReviews = reviews.length;

        const averageRating = totalReviews
            ? Number((
                reviews.reduce((sum, review) => sum + review.rating, 0) /
                totalReviews
            ).toFixed(1))
            : 0;

        return res.status(200).json({
            success: true,
            totalReviews,
            averageRating,
            reviews
        });

    } catch (error) {
        console.error("Get Professional Reviews Error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to fetch reviews"
        });
    }
};

// CUSTOMER GETS THEIR OWN REVIEWS
const getMyReviews = async (req, res) => {
    try {
        const reviews = await Review.find({
            customer: req.user.id
        })
            .populate({
                path: "professional",
                select: "user serviceCategories city",
                populate: {
                    path: "user",
                    select: "name"
                }
            })
            .populate("booking", "scheduledAt status")
            .sort({ createdAt: -1 });

        return res.status(200).json({
            success: true,
            count: reviews.length,
            reviews
        });

    } catch (error) {
        console.error("Get My Reviews Error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to fetch your reviews"
        });
    }
};

// ADMIN GETS ALL REVIEWS
const getAllReviews = async (req, res) => {
    try {
        const reviews = await Review.find()
            .populate("customer", "name email")
            .populate({
                path: "professional",
                select: "user city",
                populate: {
                    path: "user",
                    select: "name email"
                }
            })
            .populate("booking", "scheduledAt status")
            .sort({ createdAt: -1 });

        return res.status(200).json({
            success: true,
            count: reviews.length,
            reviews
        });

    } catch (error) {
        console.error("Get All Reviews Error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to fetch reviews"
        });
    }
};

module.exports = {
    createReview,
    getProfessionalReviews,
    getMyReviews,
    getAllReviews
};
