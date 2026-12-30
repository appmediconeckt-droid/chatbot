import EntriesSelect from "../EntriesSelect.jsx";
import { usePortalTranslator, usePortalLocale, PortalElement, PortalText } from "../../common/PortalTranslation";
import React, { useEffect, useState } from 'react';
import api from '../../../axiosConfig.js';
import { subscribeSocketRefresh } from '../../../hooks/useSocketRefresh.js';
import './DoctorWallet.css';
import { matchesTransactionDate } from './transactionDate.js';
import EarningsCurrencyNote from '../../common/EarningsCurrencyNote.jsx';
import { formatEarning } from '../../../utils/earningsCurrency.js';


export default function DoctorWallet() {
  const translateUi = usePortalTranslator();
  const portalLocale = usePortalLocale();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const money = value => formatEarning(value, data?.displayCurrency);

  const [attempt, setAttempt] = useState(0);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('all');
  const [method, setMethod] = useState('all');
  const [transactionDate, setTransactionDate] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [settling, setSettling] = useState('');
  const [notice, setNotice] = useState('');
  const settle = async row => {
    setSettling(row.id); setNotice('');
    try {
      const { data: result } = await api.post(`/api/payments/wallet/${row.id}/settlement`, { checkOnly: row.payoutRequested });
      setNotice((data?.mode === 'test' ? 'Test payout: ' : '') + (result.settlementStatus === 'completed' ? 'Bank settlement completed.' : result.settlementStatus === 'failed' ? 'Bank settlement failed. The amount is available again. Contact support before retrying.' : 'Settlement is processing. Use Check status to confirm the bank result.'));
    } catch (err) { setNotice(err.response?.data?.message || 'Settlement could not be confirmed. Check status before trying again.'); }
    finally { setSettling(''); setAttempt(value => value + 1); }
  };
  const setupTestBank = async () => {
    setSettling('bank'); setNotice('');
    try { const { data: result } = await api.post('/api/payments/wallet/test-bank'); setNotice(result.message); }
    catch (err) { setNotice(err.response?.data?.message || 'Test bank setup failed. Check RazorpayX configuration.'); }
    finally { setSettling(''); setAttempt(value => value + 1); }
  };
  useEffect(() => {
    let active = true;
    const refresh = async () => {
      try { const response = await api.get('/api/payments/wallet'); if (active) { setData(response.data); setError(''); } }
      catch { if (active) setError('Wallet could not be loaded. Please retry.'); }
    };
    void refresh();
    const unsubscribe = subscribeSocketRefresh(refresh, ['wallet:updated', 'appointments:updated'], { initial: false });
    window.addEventListener('focus', refresh);
    const timer = window.setInterval(refresh, 30000);
    return () => { active = false; unsubscribe(); window.removeEventListener('focus', refresh); window.clearInterval(timer); };
  }, [attempt]);
  const testing = data?.mode === 'test';
  const wallet = data;
  const transactions = (wallet?.transactions || []).filter(row =>
    matchesTransactionDate(row.createdAt, transactionDate) &&
    (status === 'all' || row.status === status) && (method === 'all' || row.method === method) &&
    [row.patient, row.appointmentId, row.paymentId, row.clinic].some(value => String(value || '').toLowerCase().includes(search.trim().toLowerCase())));
  const pages = Math.max(1, Math.ceil(transactions.length / pageSize));
  const currentPage = Math.min(page, pages);
  const visible = transactions.slice((currentPage - 1) * pageSize, currentPage * pageSize);
  return <PortalElement as="section" className="doctor-earnings-wallet" aria-label="Doctor earnings wallet">
    <header className="dew-heading"><span className="dew-icon"><i className="fa-solid fa-wallet" aria-hidden="true" /></span><div><h1><PortalText text={"Earnings"} /></h1><p><PortalText text={"Your wallet balance and appointment payment transactions"} /></p></div></header>
    {notice && <p role="status">{translateUi(notice)}</p>}
    {data && (!data.settlement?.bankSaved || data.settlement?.enabled || data.settlement?.bankReady) && <aside className="dew-settlement-setup">
      {!data.settlement?.bankSaved && <p><PortalText text={"Save receiving bank details in Settings ? Payment before setting up payouts."} /></p>}
      {data.settlement?.enabled && data.settlement?.bankSaved && !data.settlement?.bankReady && (testing
        ? <button type="button" disabled={Boolean(settling)} onClick={setupTestBank}><PortalText text={"Set up test bank"} /></button>
        : <p><PortalText text={"Your receiving bank account needs platform verification."} /></p>)}
      {data.settlement?.bankReady && <p>{testing ? <PortalText text={"Test bank beneficiary ready."} /> : <PortalText text={"Receiving bank account verified."} />}<PortalText text={" Complete an appointment to make its earning available for payout."} /></p>}
    </aside>}
    {error && <p role="alert">{translateUi(error)}</p>}
    {!data && !error && <p role="status"><PortalText text={"Loading wallet..."} /></p>}
    <EarningsCurrencyNote display={data?.displayCurrency} />
    {wallet && <><div className="dew-balances">{[['pending', 'Pending earnings'], ['available', 'Available balance'], ['processing', 'Settlement processing'], ['settled', 'Settled to bank'], ['platformFees', 'Platform fees'], ['held', 'Cancellation / refund review']].map(([key, title]) => <div key={key}><span>{<PortalText text={title} />}</span><strong>{money(wallet.summary[key])}</strong></div>)}</div>
    <h2><PortalText text={"Transaction history"} /></h2>
    <div className="dew-filters">
      <label data-search-field><PortalText text={"Search transactions"} /><PortalElement as="input" type="search" value={search} placeholder="Patient, appointment, reference or clinic" onChange={event => { setSearch(event.target.value); setPage(1); }} /></label>
      <label><PortalText text="Date" /><PortalElement as="input" type="date" value={transactionDate} aria-label="Filter transactions by date" onChange={event => { setTransactionDate(event.target.value); setPage(1); }} /></label>
      <label><PortalText text={"Status"} /><select value={status} onChange={event => { setStatus(event.target.value); setPage(1); }}><option value="all"><PortalText text={"All statuses"} /></option><option value="pending"><PortalText text={"Pending earnings"} /></option><option value="available"><PortalText text={"Available balance"} /></option><option value="processing"><PortalText text={"Processing"} /></option><option value="settled"><PortalText text={"Settled to bank"} /></option><option value="held"><PortalText text={"Refund review"} /></option></select></label>
      <label><PortalText text={"Payment method"} /><select value={method} onChange={event => { setMethod(event.target.value); setPage(1); }}><option value="all"><PortalText text={"All methods"} /></option><option value="credit_card"><PortalText text={"Credit card"} /></option><option value="debit_card"><PortalText text={"Debit card"} /></option><option value="upi"><PortalText text={"UPI"} /></option><option value="wallet"><PortalText text={"Wallet"} /></option></select></label>
    </div>
    <div className="dew-history"><table><caption><PortalText text={"Payment transaction history"} /></caption><thead><tr>{['Date', 'Patient', 'Appointment / reference', 'Clinic', 'Method', 'Total', 'Platform fee', 'Your earning', 'Status', 'Bank settlement'].map(title => <th key={title}>{<PortalText text={title} />}</th>)}</tr></thead><tbody>{visible.map(row => <tr key={row.id}><td>{new Date(row.createdAt).toLocaleString(portalLocale)}</td><td>{row.patient}</td><td>{row.appointmentId}<br /><small>{row.paymentId}</small></td><td>{row.clinic}</td><td>{<PortalText text={row.method.replaceAll('_', ' ')} />}</td><td>{money(row.gross)}</td><td>{money(row.platformFee)}</td><td>{money(row.net)}</td><td>{<PortalText text={({ processing: 'Bank settlement processing', pending: 'Pending appointment completion', available: 'Available · bank settlement pending', held: 'Held for refund review', settled: 'Bank settlement completed' })[row.status]} />}</td><td>{row.payoutUtr && <small><PortalText text={"UTR: "} />{row.payoutUtr}<br /></small>}{row.payoutFailure && <small>{row.payoutFailure}<br /></small>}{(row.payoutRequested || row.status === 'available') && <button type="button" disabled={Boolean(settling) || (!row.payoutRequested && (!data.settlement?.enabled || !data.settlement?.bankReady))} onClick={() => settle(row)}>{settling === row.id ? <PortalText text={"Checking..."} /> : row.payoutRequested ? <PortalText text={"Check status"} /> : testing ? <PortalText text={"Test bank payout"} /> : <PortalText text={"Settle to bank"} />}</button>}</td></tr>)}</tbody></table>{!transactions.length && <p>{wallet.transactions.length ? <PortalText text={"No transactions match your filters."} /> : <PortalText text={"No payments received yet."} />}</p>}</div><nav className="dew-pagination" aria-label="Transaction pages">
      <p><PortalText text="Showing" /> {transactions.length ? (currentPage - 1) * pageSize + 1 : 0} <PortalText text="to" /> {Math.min(currentPage * pageSize, transactions.length)} <PortalText text="of" /> {transactions.length} <PortalText text="transactions" /></p>
      <div className="dew-pagination-buttons">
        <EntriesSelect value={pageSize} onChange={size => { setPageSize(size); setPage(1); }} />
        <button type="button" aria-label="Previous page" disabled={currentPage === 1} onClick={() => setPage(currentPage - 1)}><i className="fa-solid fa-chevron-left" aria-hidden="true" /></button>
        {Array.from({ length: pages }, (_, index) => index + 1).map(number => <button type="button" key={number} className={number === currentPage ? "active" : ""} aria-label={`Page ${number}`} aria-current={number === currentPage ? "page" : undefined} onClick={() => setPage(number)}>{number}</button>)}
        <button type="button" aria-label="Next page" disabled={currentPage === pages} onClick={() => setPage(currentPage + 1)}><i className="fa-solid fa-chevron-right" aria-hidden="true" /></button>
      </div>
    </nav></>}
  </PortalElement>;
}


