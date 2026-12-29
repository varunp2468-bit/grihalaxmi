import { Download, PackageMinus, Receipt, Truck, Warehouse } from 'lucide-react';
import { useApp } from '../AppContext.jsx';
import { api } from '../api.js';
import { DataTable, Heading, Panel, SearchableTable, Stat, Tag } from '../components/ui.jsx';
import { AddButton } from './Master.jsx';
import { HISTORY_HEADS, StockTable, historyRows } from './shared.jsx';
import { day, fmt, rupees, sum } from '../utils.js';

export function Billing() {
  const { data, can, fertName } = useApp();
  if (!can('billing')) return <Heading title="Billing Management" sub="Your role does not have access to billing." />;
  const rows = data.bills.map((b) => ({
    key: b.id,
    text: `${b.id} ${day(b.date)} ${b.items[0]?.retailer ?? ''} ${b.reference ?? ''} ${b.items.map((i) => fertName(i.fertilizerId)).join(' ')} ${rupees(b.total)}`,
    cells: [<strong>{b.id}</strong>, day(b.date), b.items[0]?.retailer, b.reference || '—',
      b.items.map((i, n) => <span key={i.fertilizerId}>{n > 0 && <br />}{fertName(i.fertilizerId)}: {fmt(i.qty)} × {rupees(i.rate)}</span>),
      <strong>{rupees(b.total)}</strong>],
  }));
  return (<>
    <Heading title="Billing Management" sub="Bill a dispatched load at the applicable rate." action={<AddButton type="billing" label="Create bill" />} />
    <SearchableTable placeholder="Search bill, retailer or reference..." heads={['BILL', 'DATE', 'RETAILER', 'DISPATCH', 'ITEMS (QTY × RATE)', 'TOTAL']} rows={rows} empty="No bills yet." />
  </>);
}

function exportCsv(data) {
  const cell = (v) => {
    let s = String(v ?? '');
    if (/^[=+\-@]/.test(s)) s = "'" + s; // stop spreadsheet formula injection
    return `"${s.replaceAll('"', '""')}"`;
  };
  const rows = [['Fertilizer', 'Product Code', 'Weight', 'Combination', 'Available Bags', 'Status'],
    ...data.fertilizers.map((f) => [f.name, f.code, f.weight, f.combination, f.stock, f.status])];
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob(['﻿' + rows.map((r) => r.map(cell).join(',')).join('\r\n')], { type: 'text/csv' }));
  link.download = `grihalaxmi-stock-${data.today}.csv`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}

export function Reports() {
  const { data, can } = useApp();
  const { fertilizers, inward, outward, bills } = data;
  return (<>
    <Heading title="Reports" sub="Current stock position and totals." />
    <div className="stats-grid">
      <Stat label="AVAILABLE STOCK" value={fmt(sum(fertilizers, (f) => f.stock)) + ' bags'} icon={Warehouse} note="Current closing stock" />
      <Stat label="UNLOADING SHORTAGE" value={fmt(sum(inward.filter((x) => x.status === 'CONFIRMED'), (x) => x.received - x.unloaded)) + ' bags'} icon={PackageMinus} note="Received minus unloaded" />
      <Stat label="DISPATCHES" value={outward.length} icon={Truck} note="All outward records" />
      {can('billing') && <Stat label="BILLED VALUE" value={rupees(sum(bills, (b) => b.total))} icon={Receipt} note={`${bills.length} bills`} />}
    </div>
    <Panel title="Current stock report" sub="Product-wise available quantity"
      action={<button className="btn btn-light" id="exportCsv" onClick={() => exportCsv(data)}><Download /> Export CSV</button>}>
      <StockTable />
    </Panel>
  </>);
}

export function History() {
  const { data, fertName } = useApp();
  return (<>
    <Heading title="Transaction History" sub="Every stock movement, newest first." />
    <SearchableTable placeholder="Search reference, fertilizer or vehicle..." heads={HISTORY_HEADS} rows={historyRows(data.history, fertName)} empty="No stock movements yet." />
  </>);
}

export function Users() {
  const { data, can, refresh, toast } = useApp();
  if (!can('users')) return <Heading title="Users" sub="Only the Owner can manage users." />;
  const toggle = async (u) => {
    try { await api(`users/${u.id}/active`, { active: !u.active }); await refresh(); }
    catch (error) { toast(error.message); }
  };
  const rows = data.users.map((u) => ({
    key: u.id, text: '',
    cells: [<strong>{u.name}</strong>, u.username, u.role, <Tag text={u.active ? 'Active' : 'Disabled'} kind={u.active ? '' : 'low'} />,
      u.id === data.user.id ? 'You' : <button className="text-link" onClick={() => toggle(u)}>{u.active ? 'Disable' : 'Enable'}</button>],
  }));
  return (<>
    <Heading title="Users" sub="Who can sign in, and what they can do." action={<AddButton type="users" label="Add user" />} />
    <Panel title="Accounts" sub="Disabled users are signed out on their next action">
      <DataTable heads={['NAME', 'USERNAME', 'ROLE', 'STATUS', 'ACTION']} rows={rows} empty="No users." />
    </Panel>
  </>);
}
