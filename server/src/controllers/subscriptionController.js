const mongoose = require("mongoose");
const { randomBytes } = require("crypto");

const Subscription = require("../models/Subscription");
const Payment = require("../models/Payment");
const Plan = require("../models/Plan");
const createNotification = require("../utils/createNotification");

// PURCHASE OR UPGRADE SUBSCRIPTION WITH DEMO PAYMENT
const purchaseSubscription = async (req, res) => {
    const { planId, paymentMethod } = req.body;

    if (!mongoose.isValidObjectId(planId)) {
        return res.status(400).json({
            success: false,
            message: "A valid subscription plan is required"
        });
    }

    if (!["upi", "card", "netbanking"].includes(paymentMethod)) {
        return res.status(400).json({
            success: false,
            message: "Invalid payment method"
        });
    }

    const session = await mongoose.startSession();

    let purchasedSubscription;
    let paymentDetails;
    let planName;
    let isUpgrade = false;

    try {
        await session.withTransaction(async () => {
            const now = new Date();

            // Expire subscriptions whose validity has ended.
            await Subscription.updateMany(
                {
                    customer: req.user.id,
                    status: "active",
                    endDate: { $lte: now }
                },
                {
                    $set: { status: "expired" }
                },
                { session }
            );

            // Find requested active plan.
            const plan = await Plan.findOne({
                _id: planId,
                isActive: true
            }).session(session);

            if (!plan) {
                const error = new Error("Subscription plan not found");
                error.statusCode = 404;
                throw error;
            }

            // Find customer's current active subscription.
            const existingSubscription = await Subscription.findOne({
                customer: req.user.id,
                status: "active",
                endDate: { $gt: now }
            }).session(session);

            let amountToPay = plan.price;

            if (existingSubscription) {
                const currentPlan = await Plan.findById(
                    existingSubscription.plan
                ).session(session);

                if (!currentPlan) {
                    const error = new Error(
                        "Current subscription plan could not be found"
                    );
                    error.statusCode = 404;
                    throw error;
                }

                if (String(currentPlan._id) === String(plan._id)) {
                    const error = new Error(
                        "You already have this subscription plan"
                    );
                    error.statusCode = 409;
                    throw error;
                }

                // Only allow upgrades, not downgrades.
                if (plan.price <= currentPlan.price) {
                    const error = new Error(
                        "You can only upgrade to a higher-priced plan"
                    );
                    error.statusCode = 400;
                    throw error;
                }

                // Charge only the difference between the plans.
                amountToPay = plan.price - currentPlan.price;

                // Preserve old subscription as history.
                existingSubscription.status = "cancelled";
                await existingSubscription.save({ session });

                isUpgrade = true;
            }

            const startDate = now;

            const endDate = new Date(
                startDate.getTime() +
                plan.durationDays * 24 * 60 * 60 * 1000
            );

            // Create the new subscription.
            const [subscription] = await Subscription.create(
                [{
                    customer: req.user.id,
                    plan: plan._id,
                    planName: plan.name,
                    amountPaid: amountToPay,
                    durationDays: plan.durationDays,
                    startDate,
                    endDate,
                    serviceAllowances: plan.serviceAllowances
                }],
                { session }
            );

            const transactionId =
                "HC" +
                Date.now() +
                randomBytes(4).toString("hex").toUpperCase();

            // Save demo payment.
            const [payment] = await Payment.create(
                [{
                    customer: req.user.id,
                    subscription: subscription._id,
                    amount: amountToPay,
                    paymentMethod,
                    transactionId,
                    status: "success"
                }],
                { session }
            );

            purchasedSubscription = subscription;
            planName = plan.name;

            paymentDetails = {
                amount: payment.amount,
                paymentMethod: payment.paymentMethod,
                transactionId: payment.transactionId,
                status: payment.status,
                paymentType: "demo"
            };
        });

        // Notify after transaction succeeds.
        await createNotification({
            recipient: req.user.id,
            title: isUpgrade
                ? "Subscription upgraded"
                : "Subscription activated",
            message: isUpgrade
                ? `Your subscription has been upgraded to ${planName}.`
                : `Your ${planName} subscription has been activated successfully.`,
            type: "subscription_purchased"
        });

        return res.status(201).json({
            success: true,
            message: isUpgrade
                ? "Subscription upgraded successfully"
                : "Subscription purchased successfully",
            subscription: purchasedSubscription,
            payment: paymentDetails
        });

    } catch (error) {
        if (error.statusCode) {
            return res.status(error.statusCode).json({
                success: false,
                message: error.message
            });
        }

        if (
            error.code === 11000 &&
            error.keyPattern?.customer
        ) {
            return res.status(409).json({
                success: false,
                message: "An active subscription already exists"
            });
        }

        console.error("Purchase Subscription Error:", error);

        return res.status(500).json({
            success: false,
            message: "Subscription purchase failed"
        });

    } finally {
        await session.endSession();
    }
};

// GET CUSTOMER SUBSCRIPTION
const getMySubscription = async (req, res) => {
    try {
        const subscription = await Subscription.findOne({
            customer: req.user.id
        })
            .populate("plan", "name description price features")
            .sort({ createdAt: -1 });

        if (!subscription) {
            return res.status(404).json({
                success: false,
                message: "No subscription found"
            });
        }

        if (
            subscription.status === "active" &&
            subscription.endDate <= new Date()
        ) {
            subscription.status = "expired";
            await subscription.save();
        }

        return res.status(200).json({
            success: true,
            subscription
        });

    } catch (error) {
        console.error("Get Subscription Error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to retrieve subscription"
        });
    }
};

module.exports = {
    purchaseSubscription,
    getMySubscription
};
