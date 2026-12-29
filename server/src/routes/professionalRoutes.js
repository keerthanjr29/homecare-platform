
const express = require("express");
const router = express.Router();

const {
    registerProfessional
} = require("../controllers/professionalController");

const {
    getProfessionalDashboard,
    getProfessionalEarnings
} = require("../controllers/professionalDashboardController");

const {
    updateAvailability
} = require("../controllers/professionalSettingsController");

const {
    protect,
    authorizeRoles
} = require("../middleware/authMiddleware");

const requireApprovedProfessional =
    require("../middleware/professionalMiddleware");

router.post("/register", registerProfessional);

router.get(
    "/dashboard",
    protect,
    authorizeRoles("professional"),
    requireApprovedProfessional,
    getProfessionalDashboard
);

router.get(
    "/earnings",
    protect,
    authorizeRoles("professional"),
    requireApprovedProfessional,
    getProfessionalEarnings
);

router.patch(
    "/availability",
    protect,
    authorizeRoles("professional"),
    requireApprovedProfessional,
    updateAvailability
);

module.exports = router;
