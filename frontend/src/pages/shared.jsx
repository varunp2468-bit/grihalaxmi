import { DataTable, SearchableTable, Tag } from '../components/ui.jsx';
import { useApp } from '../AppContext.jsx';
import { day, fmt } from '../utils.js';

export const StockTag = ({ f }) => <Tag text={f.status} kind={f.status === 'Available' ? '' : 'low'} />;

export function stockRows(fertilizers) {
  return fertilizers.map((f) => ({
    key: f.id,
    text: `${f.name} ${f.code} ${f.weight} ${f.combination} ${f.status}`,
    cells: [<strong>{f.name}</strong>, f.code, f.weight, f.combination, <strong>{fmt(f.stock)} bags</strong>, fmt(f.reorderLevel), <StockTag f={f} />],
  }));
}
export const STOCK_HEADS = ['FERTILIZER', 'PRODUCT CODE', 'WEIGHT', 'COMBINATION', 'AVAILABLE', 'REORDER BELOW', 'STATUS'];

export function StockTable({ searchable = false, placeholder }) {
  const { data, fertName } = useApp();
  const rows = stockRows(data.fertilizers);
  const props = { heads: STOCK_HEADS, rows, empty: 'No fertilizers added yet.' };
  return searchable ? <SearchableTable placeholder={placeholder} {...props} /> : <DataTable {...props} />;
}

export function historyRows(history, fertName) {
  return history.map((t) => ({
    key: t.id,
    text: `${t.type} ${t.reference} ${fertName(t.fertilizerId)} ${t.vehicle || ''} ${day(t.date)} ${t.date.slice(11)}`,
    cells: [<strong>{t.type}</strong>, t.reference, fertName(t.fertilizerId), t.vehicle || '—',
      `${day(t.date)} ${t.date.slice(11)}`, t.qtyIn ? fmt(t.qtyIn) : '—', t.qtyOut ? fmt(t.qtyOut) : '—'],
  }));
}
export const HISTORY_HEADS = ['TYPE', 'REFERENCE', 'FERTILIZER', 'VEHICLE', 'RECORDED', 'IN', 'OUT'];
