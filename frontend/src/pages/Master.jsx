import { Plus } from 'lucide-react';
import { useApp } from '../AppContext.jsx';
import { Heading, SearchableTable } from '../components/ui.jsx';
import { StockTable } from './shared.jsx';

export const AddButton = ({ type, label }) => {
  const { can, openModal } = useApp();
  return can(type) ? <button className="btn btn-primary" data-add={type} onClick={() => openModal(type)}><Plus /> {label}</button> : null;
};

export function Fertilizers() {
  return (<>
    <Heading title="Fertilizer Master" sub="Products handled at your godown." action={<AddButton type="fertilizers" label="Add fertilizer" />} />
    <StockTable searchable placeholder="Search name or product code..." />
  </>);
}

export function Inventory() {
  return (<>
    <Heading title="Godown Inventory" sub="Live view of available fertilizer stock." />
    <StockTable searchable placeholder="Search inventory..." />
  </>);
}

export function Retailers() {
  const { data } = useApp();
  const rows = data.retailers.map((r) => ({
    key: r.id, text: `${r.name} ${r.contact} ${r.address}`,
    cells: [<strong>{r.name}</strong>, r.contact, r.address],
  }));
  return (<>
    <Heading title="Retailers" sub="Shops you dispatch and bill to." action={<AddButton type="retailers" label="Add retailer" />} />
    <SearchableTable placeholder="Search retailer, phone or town..." heads={['NAME', 'CONTACT', 'ADDRESS']} rows={rows} empty="No retailers added yet." />
  </>);
}
