import test from 'node:test';
import assert from 'node:assert/strict';
import { getRecordedWalletTransactions } from '../src/utils/walletTransactions.js';

test('unpaid orders do not contribute credits or appear in the wallet ledger', () => {
    const transactions = [
        { type: 'credit', status: 'completed', amount: 500 },
        { type: 'credit', status: 'pending', amount: 1000 },
        { type: 'credit', status: 'failed', amount: 2000 },
        { type: 'credit', amount: 3000 },
        { type: 'debit', status: 'completed', amount: 100 },
        { type: 'debit', status: 'hold', amount: 50 },
        { type: 'refund', status: 'pending', amount: 25 },
    ];
    const recorded = getRecordedWalletTransactions(transactions);
    assert.deepEqual(recorded, [transactions[0], ...transactions.slice(4)]);
    assert.equal(recorded.filter(tx => tx.type === 'credit').reduce((sum, tx) => sum + tx.amount, 0), 500);
    assert.equal(transactions.length, 7);
});

test('a reconciled payment becomes visible once completed', () => {
    const pending = { type: 'credit', status: 'pending', amount: 1000 };
    assert.deepEqual(getRecordedWalletTransactions([pending]), []);
    const completed = { ...pending, status: 'completed' };
    assert.deepEqual(getRecordedWalletTransactions([completed]), [completed]);
    assert.deepEqual(getRecordedWalletTransactions(), []);
});
