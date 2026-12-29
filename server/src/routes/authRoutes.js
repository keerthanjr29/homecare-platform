
const express = require("express");
const router = express.Router();

const {
    registerUser,
    loginUser
} = require("../controllers/authController");

const {
    protect,
    authorizeRoles
} = require("../middleware/authMiddleware");

const requireApprovedProfessional = require("../middleware/professionalMiddleware");

// CUSTOMER REGISTRATION & LOGIN
router.post("/register", registerUser);
router.post("/login", loginUser);

// CUSTOMER DASHBOARD
router.get(
    "/customer-dashboard",
    protect,
    authorizeRoles("customer"),
    (req, res) => {
        res.status(200).json({
            success: true,
            message: "Welcome to Customer Dashboard!"
        });
    }
);

// APPROVED PROFESSIONAL DASHBOARD
router.get(
    "/professional-dashboard",
    protect,
    authorizeRoles("professional"),
    requireApprovedProfessional,
    (req, res) => {
        res.status(200).json({
            success: true,
            message: "Welcome to Approved Professional Dashboard!",
            professional: {
                id: req.professional._id,
                serviceCategories: req.professional.serviceCategories,
                verificationStatus: req.professional.verificationStatus
            }
        });
    }
);

// ADMIN DASHBOARD
router.get(
    "/admin-dashboard",
    protect,
    authorizeRoles("admin"),
    (req, res) => {
        res.status(200).json({
            success: true,
            message: "Welcome to Admin Dashboard!"
        });
    }
);

// PROFILE ROUTE
router.get("/profile", protect, (req, res) => {
    res.status(200).json({
        success: true,
        message: "Protected profile accessed successfully!",
        user: req.user
    });
});

module.exports = router;
