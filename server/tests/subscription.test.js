const request = require("supertest");

const BASE_URL = process.env.BASE_URL || "http://localhost:5000";

let customerToken;
let professionalToken;
let adminToken;

async function login(email, password) {
    const response = await request(BASE_URL)
        .post("/api/auth/login")
        .send({ email, password });

    expect(response.status).toBe(200);
    return response.body.token;
}

beforeAll(async () => {
    customerToken = await login(
        process.env.CUSTOMER_EMAIL,
        process.env.CUSTOMER_PASSWORD
    );

    professionalToken = await login(
        process.env.PROFESSIONAL_EMAIL,
        process.env.PROFESSIONAL_PASSWORD
    );

    adminToken = await login(
        process.env.ADMIN_EMAIL,
        process.env.ADMIN_PASSWORD
    );
});

describe("HomeCare Subscription API Tests", () => {

    test("Anyone can view active subscription plans", async () => {
        const response = await request(BASE_URL)
            .get("/api/plans");

        expect(response.status).toBe(200);
        expect(response.body.success).toBe(true);
        expect(Array.isArray(response.body.plans)).toBe(true);
    });

    test("Customer can view their subscription", async () => {
        const response = await request(BASE_URL)
            .get("/api/subscriptions/my-subscription")
            .set("Authorization", `Bearer ${customerToken}`);

        expect(response.status).toBe(200);
        expect(response.body.success).toBe(true);
        expect(response.body.subscription).toBeTruthy();
    });

    test("Professional cannot access customer subscription", async () => {
        const response = await request(BASE_URL)
            .get("/api/subscriptions/my-subscription")
            .set("Authorization", `Bearer ${professionalToken}`);

        expect(response.status).toBe(403);
    });

    test("Admin cannot access customer subscription", async () => {
        const response = await request(BASE_URL)
            .get("/api/subscriptions/my-subscription")
            .set("Authorization", `Bearer ${adminToken}`);

        expect(response.status).toBe(403);
    });

    test("Customer cannot purchase with an invalid plan ID", async () => {
        const response = await request(BASE_URL)
            .post("/api/subscriptions/purchase")
            .set("Authorization", `Bearer ${customerToken}`)
            .send({
                planId: "invalid-id",
                paymentMethod: "upi"
            });

        expect(response.status).toBe(400);
    });

    test("Customer cannot purchase with an invalid payment method", async () => {
        const response = await request(BASE_URL)
            .post("/api/subscriptions/purchase")
            .set("Authorization", `Bearer ${customerToken}`)
            .send({
                planId: "507f1f77bcf86cd799439011",
                paymentMethod: "cash"
            });

        expect(response.status).toBe(400);
    });

    test("Customer cannot repurchase the same active subscription plan", async () => {
        const subscriptionResponse = await request(BASE_URL)
            .get("/api/subscriptions/my-subscription")
            .set("Authorization", `Bearer ${customerToken}`);

        expect(subscriptionResponse.status).toBe(200);

        const planId = subscriptionResponse.body.subscription.plan._id;

        const response = await request(BASE_URL)
            .post("/api/subscriptions/purchase")
            .set("Authorization", `Bearer ${customerToken}`)
            .send({
                planId,
                paymentMethod: "upi"
            });

        expect(response.status).toBe(409);
        expect(response.body.message).toBe(
            "You already have this subscription plan"
        );
    });

});
