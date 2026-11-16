// Payment orders are not wallet credits until payment has completed.
// Keep non-credit records (including consultation holds) in the ledger.
export const getRecordedWalletTransactions = (transactions = []) =>
    transactions.filter((tx) => tx.type !== 'credit' || tx.status === 'completed');
