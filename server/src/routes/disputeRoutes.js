
const express = require("express");
const router = express.Router();

const {
    createDispute,
    getMyDisputes,
    getProfessionalDisputes,
    respondToDispute,
    getAllDisputes,
    resolveDispute,
    getAllRefunds
} = require("../controllers/disputeController");

const {
    protect,
    authorizeRoles
} = require("../middleware/authMiddleware");

const requireApprovedProfessional =
    require("../middleware/professionalMiddleware");

// CUSTOMER ROUTES
router.post(
    "/:bookingId",
    protect,
    authorizeRoles("customer"),
    createDispute
);

router.get(
    "/my",
    protect,
    authorizeRoles("customer"),
    getMyDisputes
);

// APPROVED PROFESSIONAL ROUTES
router.get(
    "/professional",
    protect,
    authorizeRoles("professional"),
    requireApprovedProfessional,
    getProfessionalDisputes
);

router.patch(
    "/:disputeId/respond",
    protect,
    authorizeRoles("professional"),
    requireApprovedProfessional,
    respondToDispute
);

// ADMIN ROUTES
router.get(
    "/admin/all",
    protect,
    authorizeRoles("admin"),
    getAllDisputes
);

router.get(
    "/admin/refunds",
    protect,
    authorizeRoles("admin"),
    getAllRefunds
);

router.patch(
    "/admin/:disputeId/resolve",
    protect,
    authorizeRoles("admin"),
    resolveDispute
);

module.exports = router;
