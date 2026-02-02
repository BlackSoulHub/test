import { PaymentService } from "./services/payment";

// move to database
const SUBSCRIPTION_PRICE = 100000;

interface PaymentStartPayload {
    userId: number;
}

async function handler(
    payload: PaymentStartPayload,
    userService: UserService,
    paymentService: PaymentService,
    database: DatabaseConnection,
) {
    const { userId } = payload;

    const user = await userService.getUserById(userId);
    if (!user) {
        throw new Error("User not found");
    }

    const subscription = await database.subscription.insert({
        userId,
        createdAt: new Date(),
    });

    // setup current subscription price
    const paymentId = paymentService.createPayment(
        user.id,
        SUBSCRIPTION_PRICE,
        subscription.id,
    );

    // return to frontend for display UI or redirect to payment page
    return {
        paymentId,
    };
}
