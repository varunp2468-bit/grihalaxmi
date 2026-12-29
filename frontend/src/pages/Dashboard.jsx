import { ChevronRight, Receipt, Truck, Warehouse, Wheat, PackagePlus } from 'lucide-react';
import { useApp } from '../AppContext.jsx';
import { DataTable, Heading, Panel, Stat } from '../components/ui.jsx';
import { HISTORY_HEADS, historyRows } from './shared.jsx';
import { day, fmt, rupees, sum } from '../utils.js';

function Chart({ data }) {
  const base = new Date(data.today + 'T00:00:00Z');
  const days = [...Array(7)].map((_, i) => new Date(base - (6 - i) * 864e5).toISOString().slice(0, 10));
  const rows = days.map((d) => ({
    d,
    inQty: sum(data.history.filter((t) => t.type === 'INWARD' && t.date.startsWith(d)), (t) => t.qtyIn),
    outQty: sum(data.outward.filter((o) => o.date === d), (o) => sum(o.items, (i) => i.qty)),
  }));
  const max = Math.max(1, ...rows.flatMap((r) => [r.inQty, r.outQty]));
  const Bar = ({ qty, cls, label }) => <div className={`bar ${cls}`.trim()} style={{ height: `${(qty / max) * 100}%` }} title={`${label}: ${fmt(qty)} bags`} />;
  return (
    <>
      <div className="chart-area">
        {rows.map((r) => (
          <div className="bar-group" key={r.d}>
            <div className="bar-pair"><Bar qty={r.inQty} cls="dark" label="Inward" /><Bar qty={r.outQty} cls="" label="Outward" /></div>
            <span className="bar-label">{day(r.d).slice(0, 6)}</span>
          </div>
        ))}
      </div>
      <div className="legend"><span><i className="dot" />Inward (unloaded)</span><span><i className="dot light" />Outward</span></div>
    </>
  );
}

export default function Dashboard() {
  const { data, can, openModal, navigate, fertName } = useApp();
  const { fertilizers, history, outward, bills, today, user } = data;
  const inToday = sum(history.filter((t) => t.type === 'INWARD' && t.date.startsWith(today)), (t) => t.qtyIn);
  const outToday = sum(outward.filter((o) => o.date === today), (o) => sum(o.items, (i) => i.qty));
  const low = fertilizers.filter((f) => f.status !== 'Available');
  const max = Math.max(1, ...fertilizers.map((f) => f.stock));
  const quick = [
    ['inward', PackagePlus, 'Record stock inward', 'Register incoming vehicle'],
    ['outward', Truck, 'Record stock outward', 'Manage loading & dispatch'],
    ['billing', Receipt, 'Create a bill', 'Bill a dispatched load'],
  ].filter(([type]) => can(type));

  return (
    <>
      <Heading title={`Good day, ${user.name}`} sub="Here's what's happening at your godown today." />
      <div className="stats-grid">
        <Stat label="FERTILIZER TYPES" value={fertilizers.length} icon={Wheat} note="Registered products" />
        <Stat label="AVAILABLE STOCK" value={fmt(sum(fertilizers, (f) => f.stock)) + ' bags'} icon={Warehouse} note="Across all fertilizers" />
        <Stat label="TODAY'S INWARD" value={fmt(inToday) + ' bags'} icon={PackagePlus} note="Confirmed unloaded quantity" />
        <Stat label="TODAY'S OUTWARD" value={fmt(outToday) + ' bags'} icon={Truck} note="Dispatched quantity" />
      </div>
      <div className="dashboard-grid">
        <Panel title="Stock movement" sub="Last 7 days, in bags"><Chart data={data} /></Panel>
        <Panel title="Quick actions" sub="Common godown operations">
          <div className="quick-actions">
            {quick.map(([type, Icon, title, sub]) => (
              <button key={type} className="quick-action" onClick={() => openModal(type)}>
                <Icon /><span><strong>{title}</strong><small>{sub}</small></span><ChevronRight />
              </button>
            ))}
          </div>
          <div className="mini-summary">
            <div><span>Low stock items</span><strong>{low.length}</strong></div>
            {can('billing') && <div><span>Today's billing</span><strong>{rupees(sum(bills.filter((b) => b.date === today), (b) => b.total))}</strong></div>}
          </div>
        </Panel>
      </div>
      <div className="two-panels">
        <Panel title="Inventory overview" sub="Available stock by fertilizer">
          <div className="stock-list">
            {fertilizers.length ? fertilizers.map((f) => (
              <div className="stock-row" key={f.id}>
                <span className="stock-name">{f.name}</span><span className="stock-qty">{fmt(f.stock)} bags</span>
                <div className="progress"><span style={{ width: `${(f.stock / max) * 100}%` }} /></div>
              </div>
            )) : <div className="empty-state">No fertilizers yet.</div>}
          </div>
        </Panel>
        <Panel title="Recent movements" sub="Latest stock changes"
          action={<button className="text-link" onClick={() => navigate('history')}>View all →</button>}>
          <DataTable heads={HISTORY_HEADS} rows={historyRows(history.slice(0, 6), fertName)} empty="No stock movements yet." />
        </Panel>
      </div>
    </>
  );
}
