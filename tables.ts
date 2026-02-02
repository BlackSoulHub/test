export interface User {
    id: number; // unique primary key
    login: string;
    passwordHash: string;
    email?: string;
}

export interface Subscription {
    id: number; // unique primary key
    userId: number; // index for getting user subscriptions
    expiredAt?: Date; // datetime
    startedAt?: Date; // datetime
    createdAt: Date; // datetime
}

export interface Payment {
    id: string; // unique primary key
    userId: number; // index for getting user payments
    amount: number; // amount in rubles (maybe required currency field)
    externalPaymentId: string; // unique index for searching payments by external id
    created_at: Date;
    finished_at: Date;
    status: string; // status of payment (pending, success, failed)
}

export interface WebhookEvent {
    id: number;
    payload: {
        externalPaymentId: string;
        userEmail?: string;
        amount?: number;
    }; // jsonb;
    createdAt: Date; // dateTime
    handledAt?: Date; // datetime if set - webhook was handled
    handleResult?: string; // maybe add logs or debug information
}
