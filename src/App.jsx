import { useState, useEffect } from 'react';
import { supabase } from './utils/supabaseClient';
import { fetchExchangeRate, getExchangeRate } from './utils/exchangeRate';
import Auth from './components/Auth';
import Dashboard from './components/Dashboard';
import ShipmentList from './components/ShipmentList';
import ShipmentDetail from './components/ShipmentDetail';
import ShipmentForm from './components/ShipmentForm';
import ImportExport from './components/ImportExport';

import { 
  LayoutDashboard, TableProperties, DatabaseBackup, LogOut, 
  Plus, User, RefreshCw, AlertCircle, Ship
} from 'lucide-react';

export default function App() {
  const [session, setSession] = useState(null);
  const [loadingSession, setLoadingSession] = useState(true);
  const [activeTab, setActiveTab] = useState('dashboard');
  const [shipments, setShipments] = useState([]);
  const [loadingShipments, setLoadingShipments] = useState(false);
  const [exchangeRate, setExchangeRate] = useState(getExchangeRate());
  
  // Modal states
  const [viewingShipment, setViewingShipment] = useState(null);
  const [editingShipment, setEditingShipment] = useState(null);
  const [isFormOpen, setIsFormOpen] = useState(false);
  
  // Currency global display config
  const [currencyView, setCurrencyView] = useState('both');
  const [errorMessage, setErrorMessage] = useState(null);

  // Authenticate Session
  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      setLoadingSession(false);
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session);
    });

    return () => subscription.unsubscribe();
  }, []);

  // Fetch Exchange Rate on Mount
  useEffect(() => {
    const loadRate = async () => {
      const rate = await fetchExchangeRate();
      setExchangeRate(rate);
    };
    loadRate();

    // Listen for manual rate updates
    const handleRateChange = () => {
      setExchangeRate(getExchangeRate());
    };
    window.addEventListener('exchange-rate-changed', handleRateChange);
    return () => window.removeEventListener('exchange-rate-changed', handleRateChange);
  }, []);

  // Fetch Shipments when Session is active
  const fetchShipments = async () => {
    if (!session) return;
    setLoadingShipments(true);
    setErrorMessage(null);
    try {
      const { data, error } = await supabase
        .from('shipments')
        .select('*')
        .order('id', { ascending: false });

      if (error) throw error;
      setShipments(data || []);
    } catch (err) {
      console.error('Error fetching shipments:', err);
      setErrorMessage(err.message || 'Failed to load shipment logs from Supabase database.');
    } finally {
      setLoadingShipments(false);
    }
  };

  useEffect(() => {
    if (session) {
      fetchShipments();
    }
  }, [session]);

  const handleSignOut = async () => {
    await supabase.auth.signOut();
    setSession(null);
    setShipments([]);
  };

  const handleSaveShipment = async (formData) => {
    try {
      setErrorMessage(null);
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('Session expired. Please log in again.');

      const isEdit = !!formData.id;
      
      if (isEdit) {
        const { error } = await supabase
          .from('shipments')
          .update(formData)
          .eq('id', formData.id);

        if (error) throw error;
      } else {
        // Inject user ID
        const insertData = { ...formData, created_by: user.id };
        const { error } = await supabase
          .from('shipments')
          .insert([insertData]);

        if (error) throw error;
      }

      // Close modal & reload data
      setIsFormOpen(false);
      setEditingShipment(null);
      fetchShipments();
    } catch (err) {
      console.error('Error saving shipment:', err);
      alert(err.message || 'Error occurred while saving shipment to database.');
    }
  };

  const handleDeleteShipment = async (id) => {
    try {
      setErrorMessage(null);
      const { error } = await supabase
        .from('shipments')
        .delete()
        .eq('id', id);

      if (error) throw error;
      fetchShipments();
    } catch (err) {
      console.error('Error deleting shipment:', err);
      alert('Failed to delete shipment record.');
    }
  };

  if (loadingSession) {
    return (
      <div style={styles.loaderScreen}>
        <div style={styles.loaderContainer}>
          <Ship size={48} className="spinner-icon animate-pulse" color="var(--color-primary)" />
          <span style={styles.loadingText}>Initializing portal...</span>
        </div>
      </div>
    );
  }

  if (!session) {
    return <Auth onAuthSuccess={(user) => fetchShipments()} />;
  }

  return (
    <div style={styles.appContainer}>
      {/* Navigation Header */}
      <header className="app-header">
        <div className="logo-group">
          <Ship size={24} color="var(--color-primary)" />
          <h1 className="logo-text">ShipTrack</h1>
        </div>

        <nav className="header-nav">
          <button 
            onClick={() => setActiveTab('dashboard')} 
            className={`nav-link ${activeTab === 'dashboard' ? 'active' : ''}`}
          >
            <LayoutDashboard size={18} />
            Dashboard
          </button>
          <button 
            onClick={() => setActiveTab('database')} 
            className={`nav-link ${activeTab === 'database' ? 'active' : ''}`}
          >
            <TableProperties size={18} />
            Shipment Database
          </button>
          <button 
            onClick={() => setActiveTab('bulk')} 
            className={`nav-link ${activeTab === 'bulk' ? 'active' : ''}`}
          >
            <DatabaseBackup size={18} />
            Bulk Imports / Exports
          </button>
        </nav>

        <div className="user-profile">
          <div className="profile-details">
            <User size={16} color="var(--text-secondary)" />
            <span className="user-email" title={session.user.email}>{session.user.email}</span>
          </div>
          <button onClick={handleSignOut} className="sign-out-btn" title="Sign Out">
            <LogOut size={16} />
          </button>
        </div>
      </header>

      {/* Main Panel Content */}
      <main style={styles.mainContent}>
        
        {/* Error Alert Box */}
        {errorMessage && (
          <div style={styles.errorAlert}>
            <AlertCircle size={20} />
            <div style={styles.errorTextGroup}>
              <strong>Database Connection Error</strong>
              <p>{errorMessage}</p>
            </div>
            <button onClick={fetchShipments} className="btn btn-secondary" style={styles.retryBtn}>
              <RefreshCw size={14} /> Retry Connect
            </button>
          </div>
        )}

        {/* Tab content conditional rendering */}
        {activeTab === 'dashboard' && (
          <Dashboard 
            shipments={shipments} 
            exchangeRate={exchangeRate} 
          />
        )}

        {activeTab === 'database' && (
          <div style={styles.databaseHeaderContainer}>
            <div style={styles.dbTitleRow}>
              <div>
                <h2>Active Shipment Ledger</h2>
                <p style={styles.sectionSubtitle}>View, search, and manage individual shipment logs</p>
              </div>
              <button 
                onClick={() => {
                  setEditingShipment(null);
                  setIsFormOpen(true);
                }} 
                className="btn btn-primary"
              >
                <Plus size={18} /> Log Shipment
              </button>
            </div>

            <ShipmentList
              shipments={shipments}
              exchangeRate={exchangeRate}
              onViewDetails={(s) => setViewingShipment(s)}
              onEditShipment={(s) => {
                setEditingShipment(s);
                setIsFormOpen(true);
              }}
              onDeleteShipment={handleDeleteShipment}
              currencyView={currencyView}
              setCurrencyView={setCurrencyView}
            />
          </div>
        )}

        {activeTab === 'bulk' && (
          <ImportExport 
            shipments={shipments} 
            onImportSuccess={fetchShipments} 
          />
        )}
      </main>

      {/* MODALS */}
      {/* 1. Detail View Modal */}
      {viewingShipment && (
        <ShipmentDetail
          shipment={viewingShipment}
          exchangeRate={exchangeRate}
          onClose={() => setViewingShipment(null)}
        />
      )}

      {/* 2. Form Add/Edit Modal */}
      {isFormOpen && (
        <ShipmentForm
          shipment={editingShipment}
          onSave={handleSaveShipment}
          onClose={() => {
            setIsFormOpen(false);
            setEditingShipment(null);
          }}
        />
      )}

      {/* Footer */}
      <footer style={styles.appFooter}>
        <p>© {new Date().getFullYear()} ShipTrack Logistics. All rights reserved.</p>
      </footer>
    </div>
  );
}

const styles = {
  loaderScreen: {
    height: '100vh',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    background: '#f8fafc',
  },
  loaderContainer: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: '16px',
  },
  loadingText: {
    color: 'var(--text-secondary)',
    fontSize: '0.95rem',
    fontWeight: '600',
  },
  appContainer: {
    minHeight: '100vh',
    display: 'flex',
    flexDirection: 'column',
    padding: '24px',
    maxWidth: '1440px',
    margin: '0 auto',
  },
  mainContent: {
    flexGrow: 1,
    display: 'flex',
    flexDirection: 'column',
    gap: '20px',
    marginBottom: '40px',
  },
  errorAlert: {
    display: 'flex',
    alignItems: 'center',
    gap: '16px',
    padding: '16px 20px',
    backgroundColor: '#fee2e2',
    border: '1px solid #fca5a5',
    borderRadius: '6px',
    color: '#991b1b',
    flexWrap: 'wrap',
  },
  errorTextGroup: {
    flexGrow: 1,
    fontSize: '0.88rem',
  },
  retryBtn: {
    padding: '6px 12px',
    fontSize: '0.78rem',
    backgroundColor: '#ffffff',
    border: '1px solid #fca5a5',
    color: '#991b1b',
  },
  databaseHeaderContainer: {
    display: 'flex',
    flexDirection: 'column',
    gap: '16px',
  },
  dbTitleRow: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: '16px',
  },
  sectionSubtitle: {
    fontSize: '0.85rem',
    color: 'var(--text-secondary)',
    marginTop: '2px',
  },
  appFooter: {
    borderTop: '1px solid var(--border-light)',
    paddingTop: '16px',
    textAlign: 'center',
    color: 'var(--text-muted)',
    fontSize: '0.78rem',
  }
};
