
const express = require("express");
const router = express.Router();

const {
    getPlans,
    createPlan,
    updatePlan,
    getAllPlansAdmin
} = require("../controllers/planController");

const {
    protect,
    authorizeRoles
} = require("../middleware/authMiddleware");

// Anyone can view active plans
router.get("/admin/all", protect, authorizeRoles("admin"), getAllPlansAdmin);

router.get("/", getPlans);

// Only admins can create plans
router.post(
    "/",
    protect,
    authorizeRoles("admin"),
    createPlan
);

router.patch("/:id", protect, authorizeRoles("admin"), updatePlan);

module.exports = router;
