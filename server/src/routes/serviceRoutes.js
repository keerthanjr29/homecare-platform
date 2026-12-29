
const express = require("express");
const router = express.Router();

const {
    getServices,
    createService,
    updateService,
    getAllServicesAdmin
} = require("../controllers/serviceController");

const { protect, authorizeRoles } =
    require("../middleware/authMiddleware");

router.get("/admin/all", protect, authorizeRoles("admin"), getAllServicesAdmin);

router.get("/", getServices);

router.post(
    "/",
    protect,
    authorizeRoles("admin"),
    createService
);

router.patch("/:id", protect, authorizeRoles("admin"), updateService);

module.exports = router;
