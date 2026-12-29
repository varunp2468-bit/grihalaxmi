import { useMemo, useState } from 'react';
import { Check, Plus, X } from 'lucide-react';
import { api } from '../api.js';
import { useApp } from '../AppContext.jsx';
import { fmt, rupees } from '../utils.js';

const ROLES = ['OWNER', 'MANAGER', 'STAFF', 'BILLING'];

function Field({ name, label, type = 'text', value, onChange, ...rest }) {
  return (
    <div className="field">
      <label htmlFor={`f-${name}`}>{label}</label>
      <input id={`f-${name}`} name={name} type={type} required value={value} onChange={onChange} {...rest} />
    </div>
  );
}

function Select({ name, label, value, onChange, options }) {
  return (
    <div className="field">
      <label htmlFor={`f-${name}`}>{label}</label>
      <select id={`f-${name}`} name={name} required value={value} onChange={onChange}>
        <option value="">Select</option>
        {options.map(([v, text]) => <option key={v} value={v}>{text}</option>)}
      </select>
    </div>
  );
}

let lineKey = 0;
const newLine = () => ({ key: ++lineKey, fertilizerId: '', qty: '' });

export default function FormModal({ type, onClose }) {
  const { data, refresh, toast, fertName } = useApp();
  const { today } = data;

  const unbilled = data.outward.filter((o) => !o.billId);
  const lastRate = (fertilizerId) => data.bills.flatMap((b) => b.items).find((i) => i.fertilizerId === fertilizerId)?.rate ?? '';

  const config = {
    fertilizers: { title: 'Add fertilizer', path: 'fertilizers', initial: { name: '', code: '', weight: '', combination: '', opening: 0, reorderLevel: 100 } },
    retailers: { title: 'Add retailer', path: 'retailers', initial: { name: '', contact: '', address: '' } },
    inward: { title: 'Record stock inward', path: 'inward', lines: 'vehicle', initial: { invoice: '', vehicle: '', date: today } },
    outward: { title: 'Record stock outward', path: 'outward', lines: 'vehicle', initial: { reference: '', retailerId: '', vehicle: '', date: today } },
    billing: { title: 'Create bill', path: 'bills', lines: 'bill', initial: { outwardId: '', date: today } },
    users: { title: 'Add user', path: 'users', initial: { name: '', username: '', password: '', role: '' } },
  }[type];

  const [values, setValues] = useState(config.initial);
  const [lines, setLines] = useState(config.lines === 'vehicle' ? [newLine()] : []);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const bind = (name) => ({ value: values[name], onChange: (e) => setValues({ ...values, [name]: e.target.value }) });

  const setLine = (key, field, value) => setLines(lines.map((l) => (l.key === key ? { ...l, [field]: value } : l)));

  function chooseDispatch(e) {
    const outwardId = e.target.value;
    const dispatch = data.outward.find((o) => o.id === Number(outwardId));
    setValues({ ...values, outwardId });
    setLines((dispatch?.items ?? []).map((i) => ({ key: ++lineKey, fertilizerId: i.fertilizerId, max: i.qty, qty: i.qty, rate: lastRate(i.fertilizerId) })));
  }

  const billTotal = useMemo(
    () => lines.reduce((total, l) => total + Number(l.qty || 0) * Number(l.rate || 0), 0), [lines]);

  async function submit(event) {
    event.preventDefault();
    const payload = { ...values };
    if (config.lines === 'vehicle') payload.items = lines.map((l) => ({ fertilizerId: l.fertilizerId, qty: l.qty }));
    if (config.lines === 'bill') payload.items = lines.map((l) => ({ fertilizerId: l.fertilizerId, qty: l.qty, rate: l.rate }));
    setBusy(true); // prevents double-click duplicates
    try {
      await api(config.path, payload);
      onClose();
      await refresh();
      toast('Record saved.');
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  const dateField = (label) => <Field name="date" label={label} type="date" max={today} {...bind('date')} />;

  return (
    <div className="modal-backdrop show" id="modalBackdrop" onClick={(e) => { if (e.target.id === 'modalBackdrop') onClose(); }}>
      <div className="modal" role="dialog" aria-modal="true" aria-labelledby="modalTitle">
        <div className="modal-head">
          <div><span className="eyebrow">NEW RECORD</span><h2 id="modalTitle">{config.title}</h2></div>
          <button className="icon-btn" id="modalClose" aria-label="Close" onClick={onClose}><X /></button>
        </div>
        <form id="recordForm" onSubmit={submit}>
          <div id="formFields" className="form-grid">
            {type === 'fertilizers' && (<>
              <Field name="name" label="Fertilizer name" {...bind('name')} />
              <Field name="code" label="Product code" {...bind('code')} />
              <Field name="weight" label="Weight / pack size" {...bind('weight')} />
              <Field name="combination" label="Combination" {...bind('combination')} />
              <Field name="opening" label="Opening stock (bags)" type="number" min="0" step="1" {...bind('opening')} />
              <Field name="reorderLevel" label="Low stock below (bags)" type="number" min="0" step="1" {...bind('reorderLevel')} />
            </>)}
            {type === 'retailers' && (<>
              <Field name="name" label="Retailer name" {...bind('name')} />
              <Field name="contact" label="Contact number" type="tel" {...bind('contact')} />
              <Field name="address" label="Address / town" {...bind('address')} />
            </>)}
            {type === 'inward' && (<>
              <Field name="invoice" label="Invoice number" {...bind('invoice')} />
              <Field name="vehicle" label="Vehicle number" {...bind('vehicle')} />
              {dateField('Received date')}
            </>)}
            {type === 'outward' && (<>
              <Field name="reference" label="Reference number" {...bind('reference')} />
              <Select name="retailerId" label="Retailer" options={data.retailers.map((r) => [r.id, r.name])} {...bind('retailerId')} />
              <Field name="vehicle" label="Vehicle number" {...bind('vehicle')} />
              {dateField('Dispatch date')}
            </>)}
            {type === 'billing' && (<>
              <Select name="outwardId" label="Dispatch to bill" options={unbilled.map((o) => [o.id, `${o.reference} — ${o.retailer}`])}
                value={values.outwardId} onChange={chooseDispatch} />
              {dateField('Bill date')}
            </>)}
            {type === 'users' && (<>
              <Field name="name" label="Full name" {...bind('name')} />
              <Field name="username" label="Username" autoComplete="off" {...bind('username')} />
              <Field name="password" label="Password (8+ characters)" type="password" minLength={8} autoComplete="new-password" {...bind('password')} />
              <Select name="role" label="Role" options={ROLES.map((r) => [r, r])} {...bind('role')} />
            </>)}
          </div>

          <div id="formLines">
            {config.lines === 'vehicle' && (<>
              <div id="lines">
                {lines.map((l) => (
                  <div className="line" key={l.key}>
                    <div className="field">
                      <label>Fertilizer</label>
                      <select data-field="fertilizerId" aria-label="Fertilizer" required value={l.fertilizerId} onChange={(e) => setLine(l.key, 'fertilizerId', e.target.value)}>
                        <option value="">Select</option>
                        {data.fertilizers.map((f) => <option key={f.id} value={f.id}>{f.name} ({fmt(f.stock)} in stock)</option>)}
                      </select>
                    </div>
                    <div className="field qty">
                      <label>Bags</label>
                      <input data-field="qty" aria-label="Bags" type="number" min="1" step="1" required value={l.qty} onChange={(e) => setLine(l.key, 'qty', e.target.value)} />
                    </div>
                    <button type="button" className="icon-btn" data-remove-line aria-label="Remove line"
                      onClick={() => lines.length > 1 && setLines(lines.filter((x) => x.key !== l.key))}><X /></button>
                  </div>
                ))}
              </div>
              <button type="button" className="btn btn-light add-line" id="addLine" onClick={() => setLines([...lines, newLine()])}><Plus /> Add another fertilizer</button>
            </>)}
            {config.lines === 'bill' && values.outwardId !== '' && (<>
              {lines.map((l) => (
                <div className="line" key={l.key} data-id={l.fertilizerId}>
                  <div className="field">
                    <label>{fertName(l.fertilizerId)}</label>
                    <input data-field="qty" aria-label="Billable bags" type="number" min="1" max={l.max} step="1" required value={l.qty} onChange={(e) => setLine(l.key, 'qty', e.target.value)} />
                  </div>
                  <div className="field qty">
                    <label>Rate (₹/bag)</label>
                    <input data-field="rate" aria-label="Rate per bag" type="number" min="0.01" step="0.01" required value={l.rate} onChange={(e) => setLine(l.key, 'rate', e.target.value)} />
                  </div>
                </div>
              ))}
              <p className="stat-note">Total: <strong id="billTotal">{rupees(billTotal)}</strong></p>
            </>)}
          </div>

          <p className="form-error" id="formError" role="alert">{error}</p>
          <div className="modal-actions">
            <button type="button" className="btn btn-light" id="cancelModal" onClick={onClose}>Cancel</button>
            <button type="submit" className="btn btn-primary" id="saveButton" disabled={busy}><Check /> Save record</button>
          </div>
        </form>
      </div>
    </div>
  );
}
