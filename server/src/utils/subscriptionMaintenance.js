
const Subscription = require("../models/Subscription");
const createNotification = require("./createNotification");

const runSubscriptionMaintenance = async () => {
    try {
        const now = new Date();

        // 1. Automatically expire ended subscriptions
        const expiredResult = await Subscription.updateMany(
            {
                status: "active",
                endDate: { $lte: now }
            },
            {
                $set: { status: "expired" }
            }
        );

        // 2. Find subscriptions expiring within 7 days
        const reminderDate = new Date(
            now.getTime() + 7 * 24 * 60 * 60 * 1000
        );

        const expiringSubscriptions = await Subscription.find({
            status: "active",
            endDate: {
                $gt: now,
                $lte: reminderDate
            },
            renewalReminderSentAt: null
        });

        let remindersSent = 0;

        for (const subscription of expiringSubscriptions) {
            // Claim the reminder to prevent duplicate notifications
            const claimed = await Subscription.findOneAndUpdate(
                {
                    _id: subscription._id,
                    status: "active",
                    renewalReminderSentAt: null
                },
                {
                    $set: { renewalReminderSentAt: now }
                },
                { returnDocument: "after" }
            );

            if (!claimed) continue;

            const notification = await createNotification({
                recipient: subscription.customer,
                title: "Subscription expiring soon",
                message: `Your ${subscription.planName} subscription expires on ${subscription.endDate.toDateString()}. Renew it to continue enjoying your benefits.`,
                type: "subscription_expiring"
            });

            if (notification) {
                remindersSent++;
            } else {
                // Allow a future retry if notification creation failed
                await Subscription.updateOne(
                    {
                        _id: subscription._id,
                        renewalReminderSentAt: now
                    },
                    {
                        $set: { renewalReminderSentAt: null }
                    }
                );
            }
        }

        console.log(
            `[Subscription Maintenance] Expired: ${expiredResult.modifiedCount}, reminders sent: ${remindersSent}`
        );

        return {
            expiredCount: expiredResult.modifiedCount,
            remindersSent
        };

    } catch (error) {
        console.error("Subscription Maintenance Error:", error.message);
        return null;
    }
};

module.exports = runSubscriptionMaintenance;
