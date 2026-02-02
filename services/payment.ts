import { Payment } from "../tables";

export class PaymentService {
    paymentProvider: PaymentProvider;
    database: DatabaseConnection;

    public async createPayment(
        userId: number,
        amount: number,
        subscriptionId: number,
    ): Promise<string> {
        // create payment on external payment service
        const externalPaymentId: string =
            await this.paymentProvider.createPayment(
                "Subscription on 'PRODUCT_NAME'",
                amount,
            );

        const paymentId: string = await this.database.payments.insert({
            id: uuidv4(),
            user_id: userId,
            amount,
            subscriptionId,
            externalPaymentId,
            createdAt: new Date(),
            finishedAt: null,
            status: "pending",
        });

        return paymentId;
    }

    public async getPaymentByExternalId(
        externalPaymentId: string,
    ): Promise<Payment | null> {
        return await this.database.payments.findOne({
            where: { externalPaymentId },
        });
    }

    public async makeFinished(paymentId: string): Promise<void> {
        await this.paymentProvider.notifyFinished(paymentId);
        await this.database.payments.update({
            where: {
                id: paymentId,
            },
            data: {
                finishedAt: new Date(),
                status: "finished",
            },
        });
    }

    public async makeCancelled(externalPaymentId: string): Promise<void> {
        await this.paymentProvider.notifyCancelled(externalPaymentId);
        await this.database.payments.update({
            where: {
                externalPaymentId,
            },
            data: {
                finishedAt: new Date(),
                status: "cancelled",
            },
        });
    }
}
