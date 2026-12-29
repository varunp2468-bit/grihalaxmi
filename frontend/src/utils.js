export const fmt = (n) => Number(n || 0).toLocaleString('en-IN');
export const rupees = (n) => '₹' + Number(n || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const day = (iso) => new Date(iso.slice(0, 10) + 'T00:00:00').toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
export const sum = (list, fn) => list.reduce((total, x) => total + Number(fn(x)), 0);

// Mirrors the server's role rules; the server is what enforces them.
export const CAN = {
  fertilizers: ['OWNER', 'MANAGER'], retailers: ['OWNER', 'MANAGER', 'BILLING'],
  inward: ['OWNER', 'MANAGER', 'STAFF'], outward: ['OWNER', 'MANAGER', 'STAFF'],
  billing: ['OWNER', 'MANAGER', 'BILLING'], users: ['OWNER'],
};

export const PAGES = {
  dashboard: 'Dashboard', fertilizers: 'Fertilizer Master', retailers: 'Retailers', inward: 'Stock Inward',
  unloading: 'Unloading Management', inventory: 'Godown Inventory', outward: 'Loading & Outward',
  billing: 'Billing Management', reports: 'Reports', history: 'Transaction History', users: 'Users',
};
