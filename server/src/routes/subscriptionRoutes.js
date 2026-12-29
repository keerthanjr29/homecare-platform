
const express = require("express");
const router = express.Router();

const {
    purchaseSubscription,
    getMySubscription
} = require("../controllers/subscriptionController");

const {
    protect,
    authorizeRoles
} = require("../middleware/authMiddleware");

router.use(protect, authorizeRoles("customer"));

router.post("/purchase", purchaseSubscription);

router.get("/my-subscription", getMySubscription);

module.exports = router;
