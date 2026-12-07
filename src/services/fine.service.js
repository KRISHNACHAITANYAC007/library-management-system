export const DAY_MS = 86_400_000;
export const DAILY_FINE = 10;
export const LOAN_DAYS = 10;
export const DUE_SOON_DAYS = 3;

export function calculateFine(dueDate, at = new Date()) {
    const due = new Date(dueDate).getTime();
    const end = new Date(at).getTime();
    if (!Number.isFinite(due) || !Number.isFinite(end)) throw new TypeError("Invalid fine calculation date");
    return Math.max(0, Math.ceil((end - due) / DAY_MS)) * DAILY_FINE;
}

export function withLiveFines(records, now = new Date()) {
    return records.map(record => {
        const result = record.toJSON();
        if (result.status === "issued") result.fine = calculateFine(result.dueDate, now);
        return result;
    });
}

export function dueSoonRange(now = new Date()) {
    return { $gte: now, $lte: new Date(now.getTime() + DUE_SOON_DAYS * DAY_MS) };
}
