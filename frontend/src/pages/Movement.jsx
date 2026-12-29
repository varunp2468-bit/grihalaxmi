import { useState } from 'react';
import { useApp } from '../AppContext.jsx';
import { api } from '../api.js';
import { DataTable, Heading, Panel, SearchableTable, Tag } from '../components/ui.jsx';
import { AddButton } from './Master.jsx';
import { day, fmt } from '../utils.js';

export function Inward() {
  const { data, fertName } = useApp();
  const rows = data.inward.map((x) => {
    const done = x.status === 'CONFIRMED';
    return {
      key: x.id, text: `${x.invoice} ${fertName(x.fertilizerId)} ${x.vehicle} ${day(x.date)} ${done ? 'Confirmed' : 'Pending'}`,
      cells: [<strong>{x.invoice}</strong>, fertName(x.fertilizerId), x.vehicle, day(x.date), fmt(x.received),
        done ? fmt(x.unloaded) : '—', done ? fmt(x.received - x.unloaded) : '—',
        <Tag text={done ? 'Confirmed' : 'Pending'} kind={done ? '' : 'pending'} />],
    };
  });
  return (<>
    <Heading title="Stock Inward" sub="Register incoming vehicles. Stock is added after unloading is confirmed." action={<AddButton type="inward" label="Record inward" />} />
    <SearchableTable placeholder="Search invoice or vehicle..." heads={['INVOICE', 'FERTILIZER', 'VEHICLE', 'DATE', 'RECEIVED', 'UNLOADED', 'SHORTAGE', 'STATUS']} rows={rows} empty="No inward records yet." />
  </>);
}

export function Unloading() {
  const { data, can, fertName, refresh, toast } = useApp();
  const [values, setValues] = useState({});
  const [busy, setBusy] = useState(null);
  const confirm = async (id) => {
    const value = values[id] ?? '';
    if (value === '') return toast('Enter the unloaded quantity.');
    setBusy(id);
    try {
      await api(`unloading/${id}/confirm`, { unloaded: value });
      await refresh();
      toast('Unloading confirmed. Inventory updated.');
    } catch (error) { toast(error.message); }
    finally { setBusy(null); }
  };
  const rows = data.inward.filter((x) => x.status === 'PENDING').map((x) => ({
    key: x.id, text: '',
    cells: [<strong>{x.invoice}</strong>, fertName(x.fertilizerId), x.vehicle, `${fmt(x.received)} bags`,
      can('inward')
        ? <input className="inline-input" type="number" min="0" max={x.received} step="1" id={`unload-${x.id}`} aria-label="Unloaded bags"
            value={values[x.id] ?? ''} onChange={(e) => setValues({ ...values, [x.id]: e.target.value })} />
        : '—',
      can('inward')
        ? <button className="text-link" data-confirm={x.id} disabled={busy === x.id} onClick={() => confirm(x.id)}>Confirm unloading</button>
        : 'View only'],
  }));
  return (<>
    <Heading title="Unloading Management" sub="Verify the actual unloaded quantity before it enters inventory." />
    <Panel title="Pending verification" sub="Confirm each vehicle's unloaded bags">
      <DataTable heads={['INVOICE', 'FERTILIZER', 'VEHICLE', 'RECEIVED', 'UNLOADED', 'ACTION']} rows={rows} empty="No pending unloading records." />
    </Panel>
  </>);
}

export function Outward() {
  const { data, fertName } = useApp();
  const rows = data.outward.map((o) => ({
    key: o.id,
    text: `${o.reference} ${o.retailer} ${o.vehicle} ${day(o.date)} ${o.items.map((i) => fertName(i.fertilizerId)).join(' ')} ${o.billId ? 'Bill ' + o.billId : 'Not billed'}`,
    cells: [<strong>{o.reference}</strong>, o.retailer, o.vehicle, day(o.date),
      o.items.map((i, n) => <span key={i.fertilizerId}>{n > 0 && <br />}{fertName(i.fertilizerId)}: {fmt(i.qty)}</span>),
      <Tag text={o.billId ? 'Bill ' + o.billId : 'Not billed'} kind={o.billId ? '' : 'pending'} />],
  }));
  return (<>
    <Heading title="Loading & Outward" sub="Record fertilizer loaded onto vehicles and dispatched." action={<AddButton type="outward" label="Record outward" />} />
    <SearchableTable placeholder="Search reference, retailer or vehicle..." heads={['REFERENCE', 'RETAILER', 'VEHICLE', 'DATE', 'ITEMS', 'BILL']} rows={rows} empty="No dispatches yet." />
  </>);
}
