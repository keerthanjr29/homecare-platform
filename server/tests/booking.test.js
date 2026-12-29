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
    expect(response.body.token).toBeTruthy();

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

describe("HomeCare Booking API Tests", () => {

    test("Customer can view their own bookings", async () => {
        const response = await request(BASE_URL)
            .get("/api/bookings/my-bookings")
            .set("Authorization", `Bearer ${customerToken}`);

        expect(response.status).toBe(200);
        expect(response.body.success).toBe(true);
        expect(Array.isArray(response.body.bookings)).toBe(true);
    });

    test("Professional can view assigned bookings", async () => {
        const response = await request(BASE_URL)
            .get("/api/bookings/professional")
            .set("Authorization", `Bearer ${professionalToken}`);

        expect(response.status).toBe(200);
        expect(response.body.success).toBe(true);
        expect(Array.isArray(response.body.bookings)).toBe(true);
    });

    test("Admin can view all bookings", async () => {
        const response = await request(BASE_URL)
            .get("/api/admin/bookings")
            .set("Authorization", `Bearer ${adminToken}`);

        expect(response.status).toBe(200);
        expect(response.body.success).toBe(true);
    });

    test("Customer cannot access professional bookings", async () => {
        const response = await request(BASE_URL)
            .get("/api/bookings/professional")
            .set("Authorization", `Bearer ${customerToken}`);

        expect(response.status).toBe(403);
    });

    test("Professional cannot access customer bookings", async () => {
        const response = await request(BASE_URL)
            .get("/api/bookings/my-bookings")
            .set("Authorization", `Bearer ${professionalToken}`);

        expect(response.status).toBe(403);
    });

    test("Customer cannot cancel a booking with an invalid ID", async () => {
        const response = await request(BASE_URL)
            .patch("/api/bookings/invalid-id/cancel")
            .set("Authorization", `Bearer ${customerToken}`);

        expect(response.status).toBe(400);
    });

    test("Professional cannot update a booking with an invalid ID", async () => {
        const response = await request(BASE_URL)
            .patch("/api/bookings/invalid-id/status")
            .set("Authorization", `Bearer ${professionalToken}`)
            .send({ status: "accepted" });

        expect(response.status).toBe(400);
    });

});
