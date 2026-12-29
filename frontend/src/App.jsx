import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Bell, CalendarDays, ChartNoAxesCombined, ClipboardCheck, History as HistoryIcon, LayoutDashboard, LogOut, Menu,
  PackagePlus, Receipt, Sprout, Store, Truck, Users as UsersIcon, Warehouse, Wheat, X,
} from 'lucide-react';
import { api, setUnauthorizedHandler } from './api.js';
import { AppContext } from './AppContext.jsx';
import Login from './components/Login.jsx';
import FormModal from './components/FormModal.jsx';
import Dashboard from './pages/Dashboard.jsx';
import { Fertilizers, Inventory, Retailers } from './pages/Master.jsx';
import { Inward, Outward, Unloading } from './pages/Movement.jsx';
import { Billing, History, Reports, Users } from './pages/Business.jsx';
import { CAN, PAGES, day } from './utils.js';

const NAV = [
  ['dashboard', LayoutDashboard, 'Dashboard'], ['fertilizers', Wheat, 'Fertilizer Master'], ['retailers', Store, 'Retailers'],
  ['inward', PackagePlus, 'Stock Inward'], ['unloading', ClipboardCheck, 'Unloading'], ['inventory', Warehouse, 'Godown Inventory'],
  ['outward', Truck, 'Loading & Outward'], ['billing', Receipt, 'Billing'], ['reports', ChartNoAxesCombined, 'Reports'],
  ['history', HistoryIcon, 'Transaction History'], ['users', UsersIcon, 'Users'],
];
const VIEWS = {
  dashboard: Dashboard, fertilizers: Fertilizers, retailers: Retailers, inward: Inward, unloading: Unloading,
  inventory: Inventory, outward: Outward, billing: Billing, reports: Reports, history: History, users: Users,
};

export default function App() {
  const [data, setData] = useState(null);
  const [page, setPage] = useState('dashboard');
  const [modal, setModal] = useState(null);
  const [toastText, setToastText] = useState('');
  const [toastOn, setToastOn] = useState(false);
  const [sidebar, setSidebar] = useState(false);
  const [booting, setBooting] = useState(true);
  const [isSetup, setIsSetup] = useState(false);
  const timer = useRef();

  const toast = useCallback((message) => {
    setToastText(message);
    setToastOn(true);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setToastOn(false), 3200);
  }, []);

  const showLogin = useCallback(() => {
    setData(null);
    setPage('dashboard');
    setModal(null);
    setBooting(false);
    api('status').then((s) => setIsSetup(s.needsSetup)).catch(() => {});
  }, []);

  const refresh = useCallback(async () => {
    setData(await api('data'));
    setBooting(false);
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(showLogin);
    refresh().catch(() => showLogin());
  }, [refresh, showLogin]);

  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') setModal(null); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);

  const can = (what) => !!data && CAN[what].includes(data.user.role);
  const fertName = (id) => data?.fertilizers.find((f) => f.id === Number(id))?.name ?? 'Unknown';

  const navigate = async (name) => {
    setPage(name);
    setSidebar(false);
    try { await refresh(); } catch (error) { toast(error.message); }
  };

  const openModal = (type) => {
    if (type === 'billing' && data.outward.every((o) => o.billId)) return toast('No unbilled dispatches. Record an outward entry first.');
    setModal(type);
  };

  const logout = async () => {
    try { await api('logout', {}); showLogin(); } catch (error) { toast(error.message); }
  };

  if (booting) return null;
  if (!data) return <Login isSetup={isSetup} onDone={refresh} />;

  const View = VIEWS[page];
  const { user, fertilizers, today } = data;
  const low = fertilizers.filter((f) => f.status !== 'Available').length;

  return (
    <AppContext.Provider value={{ data, can, fertName, navigate, openModal, refresh, toast }}>
      <div className="app-shell" id="appShell">
        <aside className={`sidebar${sidebar ? ' open' : ''}`} id="sidebar">
          <div className="brand">
            <div className="brand-mark"><Sprout /></div>
            <div><strong>GRIHALAXMI</strong><span>AGRO CENTER</span></div>
            <button className="icon-btn mobile-close" id="closeSidebar" aria-label="Close menu" onClick={() => setSidebar(false)}><X /></button>
          </div>
          <div className="side-label">WORKSPACE</div>
          <nav className="nav-list">
            {NAV.filter(([name]) => !['billing', 'users'].includes(name) || can(name)).map(([name, Icon, label]) => (
              <button key={name} className={`nav-item${page === name ? ' active' : ''}`} data-page={name} onClick={() => navigate(name)}>
                <Icon />{label}
              </button>
            ))}
          </nav>
          <div className="sidebar-bottom">
            <div className="user-card">
              <div className="avatar" id="avatar">{user.name.slice(0, 2).toUpperCase()}</div>
              <div className="user-info"><strong id="userName">{user.name}</strong><span id="userRole">{user.role}</span></div>
              <button className="icon-btn" id="logout" title="Sign out" aria-label="Sign out" onClick={logout}><LogOut /></button>
            </div>
            <p className="sidebar-foot">C&amp;F GODOWN MANAGEMENT<br />Version 2.0</p>
          </div>
        </aside>

        <main className="main-area">
          <header className="topbar">
            <div className="top-left">
              <button className="icon-btn menu-toggle" id="menuToggle" aria-label="Open menu" onClick={() => setSidebar(true)}><Menu /></button>
              <div className="breadcrumb">Workspace <span>/</span> <strong id="crumb">{PAGES[page]}</strong></div>
            </div>
            <div className="top-actions">
              <div className="today"><CalendarDays /><span id="todayText">{day(today)}</span></div>
              <button className="icon-btn notification" id="lowStock" title={`${low} item(s) low or out of stock`} onClick={() => navigate('inventory')}>
                <Bell />{low > 0 && <b id="lowDot" />}
              </button>
            </div>
          </header>
          <section className="content">
            <div id="pageContent"><View /></div>
            <footer>© {new Date().getFullYear()} Grihalaxmi Agro Center <span>•</span> Internal C&amp;F Management System</footer>
          </section>
        </main>
      </div>

      {modal && <FormModal key={modal} type={modal} onClose={() => setModal(null)} />}
      <div className={`toast${toastOn ? ' show' : ''}`} id="toast" role="status">{toastText}</div>
    </AppContext.Provider>
  );
}
