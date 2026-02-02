import { PaymentService } from "./services/payment";
import { Subscription, WebhookEvent } from "./tables";

async function worker(
    database: DatabaseConnection,
    logService: LogSerice,
    paymentService: PaymentService,
): Promise<void> {
    // get all or N pending webhook events
    const events: WebhookEvent[] = await database.webhookEvents.findMany({
        where: {
            handledAt: null,
        },
    });

    await Promise.all(
        events.map(async (event) => {
            // if webhook events update failed, rollback transaction
            const transaction = database.startTransaction();

            await handleWebhook(event, paymentService, transaction, logService);
            await transaction.webhookEvents.update({
                where: {
                    id: event.id,
                },
                data: {
                    handledAt: new Date(),
                },
            });

            await transaction.commit();
        }),
    );
}

async function handleWebhook(
    event: WebhookEvent,
    paymentService: PaymentService,
    database: DatabaseConnection,
    logService: LogService,
): Promise<void> {
    const { externalPaymentId, userEmail, amount } = event.payload;

    const payment =
        await paymentService.getPaymentByExternalId(externalPaymentId);

    // it's theoretically possible if paymentStart handler crashed after payment was created on payment provider side
    // we have externalPaymentId and can check if payment exists in payment provider database
    // and return users money / give subscription
    if (!payment) {
        logService.error(
            `Payment not found for external ID: ${externalPaymentId}`,
            { externalPaymentId, userEmail, amount },
        );
        throw new Error(
            `Payment not found for external ID: ${externalPaymentId}`,
        );
    }

    // payment already cancelled, but payment service send events
    if (payment.status === "canceled") {
        logService.warn(
            `Payment canceled for external ID: ${externalPaymentId}`,
            { externalPaymentId, userEmail, amount },
        );
        await paymentService.makeCancelled(externalPaymentId);
        throw new Error(
            `Payment canceled for external ID: ${externalPaymentId}`,
        );
    }

    if (payment.status === "finished") {
        logService.info(
            `Payment already finished for external ID: ${externalPaymentId}`,
            { externalPaymentId, userEmail, amount },
        );
        await paymentService.makeFinished(externalPaymentId);
        return;
    }

    // if payment amount not equal to event amount - log this
    if (payment.amount != amount) {
        logService.warn(
            `Payment amount mismatch for external ID: ${externalPaymentId}`,
            {
                externalPaymentId,
                userEmail,
                amount,
                paymentAmount: payment.amount,
            },
        );
    }

    const transaction = database.startTransaction();
    transaction.payment.update({
        where: {
            externalPaymentId,
        },
        data: {
            status: "finished",
            finishedAt: new Date(),
        },
    });

    const createdAt = new Date();
    const expiredAt = new Date();
    // subscription works 30 days
    expiredAt.setDate(createdAt.getDate() + 30);

    await transaction.subscription.insert({
        data: {
            userId: payment.userId,
            expiredAt,
            createdAt,
            paymentId: payment.id,
        },
    });

    await transaction.commit();

    await paymentService.makeFinished(payment.id);
}
