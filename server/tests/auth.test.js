jest.setTimeout(20000);
const request = require("supertest");

const BASE_URL = process.env.BASE_URL || "http://localhost:5000";

const accounts = [
    {
        role: "customer",
        email: process.env.CUSTOMER_EMAIL,
        password: process.env.CUSTOMER_PASSWORD,
        allowedRoute: "/api/auth/customer-dashboard",
        forbiddenRoutes: [
            "/api/auth/admin-dashboard",
            "/api/auth/professional-dashboard",
            "/api/admin/dashboard"
        ]
    },
    {
        role: "professional",
        email: process.env.PROFESSIONAL_EMAIL,
        password: process.env.PROFESSIONAL_PASSWORD,
        allowedRoute: "/api/professionals/dashboard",
        forbiddenRoutes: [
            "/api/auth/admin-dashboard",
            "/api/auth/customer-dashboard",
            "/api/admin/dashboard"
        ]
    },
    {
        role: "admin",
        email: process.env.ADMIN_EMAIL,
        password: process.env.ADMIN_PASSWORD,
        allowedRoute: "/api/admin/dashboard",
        forbiddenRoutes: [
            "/api/auth/customer-dashboard",
            "/api/auth/professional-dashboard",
            "/api/professionals/dashboard"
        ]
    }
];

describe("HomeCare Authentication and Authorization", () => {
    test("Protected profile rejects requests without a token", async () => {
        const response = await request(BASE_URL)
            .get("/api/auth/profile");

        expect(response.status).toBe(401);
        expect(response.body.success).toBe(false);
    });

    test.each(accounts)(
        "$role account can log in and access its permitted route",
        async (account) => {
            if (!account.email || !account.password) {
                return;
            }

            const login = await request(BASE_URL)
                .post("/api/auth/login")
                .send({
                    email: account.email,
                    password: account.password
                });

            expect(login.status).toBe(200);
            expect(login.body.success).toBe(true);
            expect(login.body.token).toBeTruthy();

            const token = login.body.token;

            const profile = await request(BASE_URL)
                .get("/api/auth/profile")
                .set("Authorization", `Bearer ${token}`);

            expect(profile.status).toBe(200);
            expect(profile.body.user.role).toBe(account.role);

            const allowed = await request(BASE_URL)
                .get(account.allowedRoute)
                .set("Authorization", `Bearer ${token}`);

            expect(allowed.status).toBe(200);
        }
    );

    test.each(accounts)(
        "$role account cannot access routes belonging to other roles",
        async (account) => {
            if (!account.email || !account.password) {
                return;
            }

            const login = await request(BASE_URL)
                .post("/api/auth/login")
                .send({
                    email: account.email,
                    password: account.password
                });

            expect(login.status).toBe(200);

            const token = login.body.token;

            for (const route of account.forbiddenRoutes) {
                const response = await request(BASE_URL)
                    .get(route)
                    .set("Authorization", `Bearer ${token}`);

                expect(response.status).toBe(403);
            }
        }
    );
});
