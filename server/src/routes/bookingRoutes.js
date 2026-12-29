
const express = require("express");
const router = express.Router();

const {
    createBooking,
    getMyBookings,
    assignProfessional,
    getProfessionalBookings,
    updateBookingStatus,
    cancelBooking
} = require("../controllers/bookingController");

const {
    protect,
    authorizeRoles
} = require("../middleware/authMiddleware");

const requireApprovedProfessional =
    require("../middleware/professionalMiddleware");

// CUSTOMER ROUTES
router.post(
    "/",
    protect,
    authorizeRoles("customer"),
    createBooking
);

router.get(
    "/my-bookings",
    protect,
    authorizeRoles("customer"),
    getMyBookings
);

router.patch(
    "/:id/cancel",
    protect,
    authorizeRoles("customer"),
    cancelBooking
);

// ADMIN ROUTE
router.patch(
    "/:id/assign",
    protect,
    authorizeRoles("admin"),
    assignProfessional
);

// PROFESSIONAL ROUTES
router.get(
    "/professional",
    protect,
    authorizeRoles("professional"),
    requireApprovedProfessional,
    getProfessionalBookings
);

router.patch(
    "/:id/status",
    protect,
    authorizeRoles("professional"),
    requireApprovedProfessional,
    updateBookingStatus
);

module.exports = router;
