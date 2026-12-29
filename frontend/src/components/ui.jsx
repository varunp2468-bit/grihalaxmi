import { useState } from 'react';
import { Search } from 'lucide-react';

export const Heading = ({ title, sub, action }) => (
  <div className="page-heading">
    <div><div className="eyebrow">GRIHALAXMI AGRO CENTER</div><h1>{title}</h1><p>{sub}</p></div>
    {action}
  </div>
);

export const Stat = ({ label, value, icon: Icon, note }) => (
  <div className="stat-card">
    <div className="stat-top"><span className="stat-label">{label}</span><span className="stat-icon"><Icon /></span></div>
    <div className="stat-value">{value}</div>
    <div className="stat-note">{note}</div>
  </div>
);

export const Tag = ({ text, kind = '' }) => <span className={`status ${kind}`.trim()}>{text}</span>;

export const Panel = ({ title, sub, action, children }) => (
  <div className="panel">
    <div className="panel-head"><div><h3>{title}</h3><p>{sub}</p></div>{action}</div>
    {children}
  </div>
);

/** rows: [{ key, cells: [node...], text }]  -  `text` is what the search box looks at. */
export function DataTable({ heads, rows, empty }) {
  return (
    <div className="table-wrap">
      <table>
        <thead><tr>{heads.map((h) => <th key={h}>{h}</th>)}</tr></thead>
        <tbody>
          {rows.length
            ? rows.map((r) => <tr key={r.key}>{r.cells.map((c, i) => <td key={i}>{c}</td>)}</tr>)
            : <tr><td colSpan={heads.length} className="empty-state">{empty}</td></tr>}
        </tbody>
      </table>
    </div>
  );
}

export function SearchableTable({ placeholder, heads, rows, empty }) {
  const [query, setQuery] = useState('');
  const q = query.trim().toLowerCase();
  const shown = q ? rows.filter((r) => r.text.toLowerCase().includes(q)) : rows;
  return (
    <div className="panel">
      <div className="search-row">
        <div className="search-box">
          <Search />
          <input id="tableSearch" placeholder={placeholder} aria-label={placeholder} value={query} onChange={(e) => setQuery(e.target.value)} />
        </div>
      </div>
      <div id="tableArea"><DataTable heads={heads} rows={shown} empty={q && rows.length ? 'No matching records.' : empty} /></div>
    </div>
  );
}
