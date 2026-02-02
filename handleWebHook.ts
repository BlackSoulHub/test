interface WebhookPayload {
    externalPaymentId: string;
    amount?: number;
}

function handler(payload: WebhookPayload, database: DatabaseConnection) {
    database.webhookEvents.insert({
        payload,
        createdAt: new Date(),
    });
}
