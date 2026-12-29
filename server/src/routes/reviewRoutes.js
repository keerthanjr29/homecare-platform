
const express = require("express");
const router = express.Router();

const {
    createReview,
    getProfessionalReviews,
    getMyReviews
} = require("../controllers/reviewController");

const {
    protect,
    authorizeRoles
} = require("../middleware/authMiddleware");

// Customer submits a review
router.post(
    "/:bookingId",
    protect,
    authorizeRoles("customer"),
    createReview
);

// Customer views their reviews
router.get(
    "/my",
    protect,
    authorizeRoles("customer"),
    getMyReviews
);

// Public professional reviews
router.get(
    "/professional/:professionalId",
    getProfessionalReviews
);

module.exports = router;
