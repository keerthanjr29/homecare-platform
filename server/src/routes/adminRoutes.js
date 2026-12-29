
const express = require("express");
const router = express.Router();

const {
    getAllCustomers,
    getAllProfessionals,
    updateUserStatus,
    getPendingProfessionals,
    approveProfessional,
    rejectProfessional,
    getAllBookings
} = require("../controllers/adminController");

const {
    getAdminDashboard,
    getCommissionReport
} = require("../controllers/adminDashboardController");

const {
    adminCancelBooking
} = require("../controllers/bookingController");

const {
    getAllReviews
} = require("../controllers/reviewController");

const {
    protect,
    authorizeRoles
} = require("../middleware/authMiddleware");

// All admin routes require admin authentication
router.use(protect, authorizeRoles("admin"));

// Dashboard and commissions
router.get("/dashboard", getAdminDashboard);
router.get("/commissions", getCommissionReport);

// Customer management
router.get("/customers", getAllCustomers);

// Professional management
router.get("/professionals", getAllProfessionals);
router.get("/professionals/pending", getPendingProfessionals);
router.patch("/professionals/:id/approve", approveProfessional);
router.patch("/professionals/:id/reject", rejectProfessional);

// Account management
router.patch("/users/:id/status", updateUserStatus);

// Booking management
router.get("/bookings", getAllBookings);
router.patch("/bookings/:id/cancel", adminCancelBooking);

// Review management
router.get("/reviews", getAllReviews);

module.exports = router;
