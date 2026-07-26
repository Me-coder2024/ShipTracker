import { useState, useMemo } from 'react';
import { 
  Search, Filter, ArrowUpDown, Eye, Edit, Trash2, 
  X, ChevronDown, ChevronUp, Calendar, AlertCircle
} from 'lucide-react';
import { formatUSD, formatINR } from '../utils/exchangeRate';

export default function ShipmentList({ 
  shipments, 
  exchangeRate, 
  onViewDetails, 
  onEditShipment, 
  onDeleteShipment,
  currencyView,
  setCurrencyView 
}) {
  const [searchTerm, setSearchTerm] = useState('');
  const [showFilters, setShowFilters] = useState(false);
  
  // Filter States
  const [filterMode, setFilterMode] = useState('');
  const [filterStatus, setFilterStatus] = useState('');
  const [filterSupplier, setFilterSupplier] = useState('');
  const [filterOriginCountry, setFilterOriginCountry] = useState('');
  const [filterDestCountry, setFilterDestCountry] = useState('');
  const [filterStartDate, setFilterStartDate] = useState('');
  const [filterEndDate, setFilterEndDate] = useState('');

  // Sort State
  const [sortField, setSortField] = useState('request_date');
  const [sortDirection, setSortDirection] = useState('desc');

  // Available unique options for dropdowns
  const uniqueSuppliers = useMemo(() => 
    [...new Set(shipments.map(s => s.supplier_name))].filter(Boolean).sort()
  , [shipments]);

  const uniqueOriginCountries = useMemo(() => 
    [...new Set(shipments.map(s => s.origin_country))].filter(Boolean).sort()
  , [shipments]);

  const uniqueDestCountries = useMemo(() => 
    [...new Set(shipments.map(s => s.destination_country))].filter(Boolean).sort()
  , [shipments]);

  // Handle Sort
  const handleSort = (field) => {
    if (sortField === field) {
      setSortDirection(sortDirection === 'asc' ? 'desc' : 'asc');
    } else {
      setSortField(field);
      setSortDirection('asc');
    }
  };

  // Filtered and Sorted shipments
  const processedShipments = useMemo(() => {
    let result = [...shipments];

    // Text Search (PO, Supplier, Description, Port)
    if (searchTerm.trim()) {
      const term = searchTerm.toLowerCase();
      result = result.filter(s => 
        (s.po_number && s.po_number.toLowerCase().includes(term)) ||
        (s.supplier_name && s.supplier_name.toLowerCase().includes(term)) ||
        (s.item_description && s.item_description.toLowerCase().includes(term)) ||
        (s.port_of_loading && s.port_of_loading.toLowerCase().includes(term)) ||
        (s.port_of_destination && s.port_of_destination.toLowerCase().includes(term))
      );
    }

    // Dropdown filters
    if (filterMode) {
      result = result.filter(s => s.mode === filterMode);
    }
    if (filterStatus) {
      result = result.filter(s => s.status === filterStatus);
    }
    if (filterSupplier) {
      result = result.filter(s => s.supplier_name === filterSupplier);
    }
    if (filterOriginCountry) {
      result = result.filter(s => s.origin_country === filterOriginCountry);
    }
    if (filterDestCountry) {
      result = result.filter(s => s.destination_country === filterDestCountry);
    }

    // Date Range (Request Date)
    if (filterStartDate) {
      const start = new Date(filterStartDate);
      result = result.filter(s => new Date(s.request_date) >= start);
    }
    if (filterEndDate) {
      const end = new Date(filterEndDate);
      // set to end of that day
      end.setHours(23, 59, 59, 999);
      result = result.filter(s => new Date(s.request_date) <= end);
    }

    // Sort
    result.sort((a, b) => {
      let aVal = a[sortField];
      let bVal = b[sortField];

      // Handle nulls
      if (aVal === undefined || aVal === null) return 1;
      if (bVal === undefined || bVal === null) return -1;

      // Handle calculations for total spend sorting
      if (sortField === 'total_cost') {
        const getCost = (s) => {
          return (parseFloat(s.sea_freight) || 0) +
                 (parseFloat(s.air_freight) || 0) +
                 (parseFloat(s.exw_charges) || 0) +
                 (parseFloat(s.local_charges) || 0) +
                 (parseFloat(s.cha_charges) || 0) +
                 (parseFloat(s.transport_charges) || 0) +
                 (parseFloat(s.freight_forwarding_charges) || 0);
        };
        aVal = getCost(a);
        bVal = getCost(b);
      }

      // String comparison
      if (typeof aVal === 'string') {
        return sortDirection === 'asc' 
          ? aVal.localeCompare(bVal) 
          : bVal.localeCompare(aVal);
      }

      // Date comparison
      if (sortField.includes('date')) {
        return sortDirection === 'asc' 
          ? new Date(aVal) - new Date(bVal)
          : new Date(bVal) - new Date(aVal);
      }

      // Number comparison
      return sortDirection === 'asc' ? aVal - bVal : bVal - aVal;
    });

    return result;
  }, [shipments, searchTerm, filterMode, filterStatus, filterSupplier, filterOriginCountry, filterDestCountry, filterStartDate, filterEndDate, sortField, sortDirection]);

  // Calculate Total Cost of Shipment row
  const getRowCost = (s) => {
    return (parseFloat(s.sea_freight) || 0) +
           (parseFloat(s.air_freight) || 0) +
           (parseFloat(s.exw_charges) || 0) +
           (parseFloat(s.local_charges) || 0) +
           (parseFloat(s.cha_charges) || 0) +
           (parseFloat(s.transport_charges) || 0) +
           (parseFloat(s.freight_forwarding_charges) || 0);
  };

  const getStatusClass = (status) => {
    switch (status) {
      case 'Order Placed': return 'placed';
      case 'Picked Up': return 'picked';
      case 'Departed': return 'departed';
      case 'In Transit': return 'transit';
      case 'Arrived': return 'arrived';
      case 'Reached': return 'reached';
      case 'Delivered': return 'delivered';
      default: return '';
    }
  };

  // Helper for delivery performance on specific row
  const renderDeliveryBadge = (s) => {
    if (s.status !== 'Delivered') {
      // Calculate delay if current date is past expected date
      if (s.expected_delivery_date) {
        const expected = new Date(s.expected_delivery_date);
        const today = new Date();
        if (today > expected) {
          const delayDays = Math.ceil((today - expected) / (1000 * 60 * 60 * 24));
          return (
            <span style={styles.delayIndicator} title="Delayed vs expected">
              <AlertCircle size={12} /> {delayDays}d Overdue
            </span>
          );
        }
      }
      return null;
    }

    if (s.shipment_received_factory_date && s.expected_delivery_date) {
      const actual = new Date(s.shipment_received_factory_date);
      const expected = new Date(s.expected_delivery_date);
      if (actual <= expected) {
        return <span style={styles.onTimeIndicator}>On Time</span>;
      } else {
        const delayDays = Math.ceil((actual - expected) / (1000 * 60 * 60 * 24));
        return (
          <span style={styles.delayIndicator}>
            Delayed ({delayDays}d)
          </span>
        );
      }
    }
    return null;
  };

  const clearAllFilters = () => {
    setSearchTerm('');
    setFilterMode('');
    setFilterStatus('');
    setFilterSupplier('');
    setFilterOriginCountry('');
    setFilterDestCountry('');
    setFilterStartDate('');
    setFilterEndDate('');
  };

  return (
    <div className="glass-panel" style={styles.container}>
      {/* List Header Actions */}
      <div style={styles.header}>
        <div style={styles.searchWrapper}>
          <Search size={18} style={styles.searchIcon} />
          <input
            type="text"
            placeholder="Search PO number, supplier, items..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            style={styles.searchInput}
          />
          {searchTerm && (
            <button onClick={() => setSearchTerm('')} style={styles.clearSearchBtn}>
              <X size={16} />
            </button>
          )}
        </div>

        <div style={styles.actionButtons}>
          <button 
            onClick={() => setShowFilters(!showFilters)} 
            className="btn btn-secondary"
            style={showFilters ? { borderColor: 'var(--color-primary)', color: 'var(--color-primary)' } : {}}
          >
            <Filter size={18} />
            Filters {showFilters ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
          </button>

          {/* Currency Toggle */}
          <div style={styles.toggleGroup}>
            <button 
              onClick={() => setCurrencyView('both')} 
              style={{ ...styles.toggleBtn, ...(currencyView === 'both' ? styles.toggleBtnActive : {}) }}
            >
              Both
            </button>
            <button 
              onClick={() => setCurrencyView('usd')} 
              style={{ ...styles.toggleBtn, ...(currencyView === 'usd' ? styles.toggleBtnActive : {}) }}
            >
              USD
            </button>
            <button 
              onClick={() => setCurrencyView('inr')} 
              style={{ ...styles.toggleBtn, ...(currencyView === 'inr' ? styles.toggleBtnActive : {}) }}
            >
              INR
            </button>
          </div>
        </div>
      </div>

      {/* Advanced Filters Panel */}
      {showFilters && (
        <div style={styles.filterPanel} className="animate-fade-in">
          <div style={styles.filterGrid}>
            <div style={styles.filterItem}>
              <label>Mode</label>
              <select value={filterMode} onChange={(e) => setFilterMode(e.target.value)}>
                <option value="">All Modes</option>
                <option value="Air">Air</option>
                <option value="Sea">Sea</option>
                <option value="Road">Road</option>
              </select>
            </div>

            <div style={styles.filterItem}>
              <label>Status</label>
              <select value={filterStatus} onChange={(e) => setFilterStatus(e.target.value)}>
                <option value="">All Statuses</option>
                <option value="Order Placed">Order Placed</option>
                <option value="Picked Up">Picked Up</option>
                <option value="Departed">Departed</option>
                <option value="In Transit">In Transit</option>
                <option value="Arrived">Arrived</option>
                <option value="Reached">Reached (Customs)</option>
                <option value="Delivered">Delivered</option>
              </select>
            </div>

            <div style={styles.filterItem}>
              <label>Supplier</label>
              <select value={filterSupplier} onChange={(e) => setFilterSupplier(e.target.value)}>
                <option value="">All Suppliers</option>
                {uniqueSuppliers.map(s => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>

            <div style={styles.filterItem}>
              <label>Origin Country</label>
              <select value={filterOriginCountry} onChange={(e) => setFilterOriginCountry(e.target.value)}>
                <option value="">All Countries</option>
                {uniqueOriginCountries.map(c => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>

            <div style={styles.filterItem}>
              <label>Destination Country</label>
              <select value={filterDestCountry} onChange={(e) => setFilterDestCountry(e.target.value)}>
                <option value="">All Countries</option>
                {uniqueDestCountries.map(c => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>

            <div style={styles.filterItem}>
              <label>From Date</label>
              <div style={styles.dateInputWrapper}>
                <Calendar size={14} style={styles.dateIcon} />
                <input 
                  type="date" 
                  value={filterStartDate} 
                  onChange={(e) => setFilterStartDate(e.target.value)} 
                  style={styles.dateInput}
                />
              </div>
            </div>

            <div style={styles.filterItem}>
              <label>To Date</label>
              <div style={styles.dateInputWrapper}>
                <Calendar size={14} style={styles.dateIcon} />
                <input 
                  type="date" 
                  value={filterEndDate} 
                  onChange={(e) => setFilterEndDate(e.target.value)} 
                  style={styles.dateInput}
                />
              </div>
            </div>
          </div>

          <div style={styles.filterActions}>
            <button onClick={clearAllFilters} className="btn btn-secondary" style={{ padding: '8px 16px', fontSize: '0.85rem' }}>
              Clear Filters
            </button>
          </div>
        </div>
      )}

      {/* Shipment Table */}
      <div style={styles.tableResponsive}>
        <table style={styles.table}>
          <thead>
            <tr>
              <th onClick={() => handleSort('id')} style={styles.thClickable}>
                Sr No <ArrowUpDown size={12} style={styles.sortIcon} />
              </th>
              <th onClick={() => handleSort('po_number')} style={styles.thClickable}>
                PO Number <ArrowUpDown size={12} style={styles.sortIcon} />
              </th>
              <th onClick={() => handleSort('supplier_name')} style={styles.thClickable}>
                Supplier <ArrowUpDown size={12} style={styles.sortIcon} />
              </th>
              <th onClick={() => handleSort('mode')} style={styles.thClickable}>
                Mode <ArrowUpDown size={12} style={styles.sortIcon} />
              </th>
              <th onClick={() => handleSort('request_date')} style={styles.thClickable}>
                Request Date <ArrowUpDown size={12} style={styles.sortIcon} />
              </th>
              <th style={styles.th}>Routes (Origin ➔ Dest)</th>
              <th onClick={() => handleSort('expected_delivery_date')} style={styles.thClickable}>
                Exp. Delivery <ArrowUpDown size={12} style={styles.sortIcon} />
              </th>
              <th onClick={() => handleSort('status')} style={styles.thClickable}>
                Status <ArrowUpDown size={12} style={styles.sortIcon} />
              </th>
              <th onClick={() => handleSort('total_cost')} style={{ ...styles.thClickable, textAlign: 'right' }}>
                Total Spend <ArrowUpDown size={12} style={styles.sortIcon} />
              </th>
              <th style={{ ...styles.th, textAlign: 'center' }}>Actions</th>
            </tr>
          </thead>
          <tbody>
            {processedShipments.length > 0 ? (
              processedShipments.map((s) => {
                const totalCost = getRowCost(s);
                return (
                  <tr key={s.id} style={styles.tr}>
                    <td style={styles.td}>#{s.id}</td>
                    <td style={{ ...styles.td, fontWeight: '700', color: 'var(--color-primary)' }}>{s.po_number}</td>
                    <td style={{ ...styles.td, fontWeight: '600' }}>{s.supplier_name}</td>
                    <td style={styles.td}>
                      <span style={{ 
                        ...styles.modePill, 
                        backgroundColor: s.mode === 'Air' ? 'rgba(0, 242, 254, 0.1)' : s.mode === 'Sea' ? 'rgba(79, 172, 254, 0.1)' : 'rgba(240, 47, 194, 0.1)',
                        color: s.mode === 'Air' ? '#00f2fe' : s.mode === 'Sea' ? '#4facfe' : '#f02fc2',
                        borderColor: s.mode === 'Air' ? '#00f2fe20' : s.mode === 'Sea' ? '#4facfe20' : '#f02fc220',
                      }}>
                        {s.mode}
                      </span>
                    </td>
                    <td style={styles.td}>{new Date(s.request_date).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}</td>
                    <td style={styles.td}>
                      <div style={styles.routeContainer}>
                        <span style={styles.countryLabel}>{s.origin_country}</span>
                        <span style={styles.routeArrow}>➔</span>
                        <span style={styles.countryLabel}>{s.destination_country}</span>
                      </div>
                    </td>
                    <td style={styles.td}>
                      <div style={styles.deliveryDateCol}>
                        <span>
                          {s.expected_delivery_date 
                            ? new Date(s.expected_delivery_date).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
                            : 'N/A'}
                        </span>
                        {renderDeliveryBadge(s)}
                      </div>
                    </td>
                    <td style={styles.td}>
                      <span className={`status-badge ${getStatusClass(s.status)}`}>
                        {s.status}
                      </span>
                    </td>
                    <td style={{ ...styles.td, textAlign: 'right', fontWeight: '700' }}>
                      <div style={styles.costCol}>
                        {(currencyView === 'usd' || currencyView === 'both') && (
                          <div style={styles.usdText}>{formatUSD(totalCost)}</div>
                        )}
                        {(currencyView === 'inr' || currencyView === 'both') && (
                          <div style={styles.inrText}>{formatINR(totalCost, exchangeRate)}</div>
                        )}
                      </div>
                    </td>
                    <td style={{ ...styles.td, textAlign: 'center' }}>
                      <div style={styles.actionsCell}>
                        <button 
                          onClick={() => onViewDetails(s)} 
                          className="action-btn"
                          title="View Progress Timeline & Charges"
                        >
                          <Eye size={16} style={{ color: 'var(--color-primary)' }} />
                        </button>
                        <button 
                          onClick={() => onEditShipment(s)} 
                          className="action-btn"
                          title="Edit Record"
                        >
                          <Edit size={16} style={{ color: 'var(--color-secondary)' }} />
                        </button>
                        <button 
                          onClick={() => {
                            if(window.confirm(`Are you sure you want to delete shipment for PO #${s.po_number}?`)) {
                              onDeleteShipment(s.id);
                            }
                          }} 
                          className="action-btn action-btn-danger"
                          title="Delete Record"
                        >
                          <Trash2 size={16} style={{ color: 'var(--color-danger)' }} />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })
            ) : (
              <tr>
                <td colSpan={10} style={styles.emptyTd}>
                  No shipments match your criteria. Add a new shipment or adjust filters.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

const styles = {
  container: {
    padding: '24px',
    display: 'flex',
    flexDirection: 'column',
    gap: '20px',
  },
  header: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: '20px',
    flexWrap: 'wrap',
  },
  searchWrapper: {
    position: 'relative',
    display: 'flex',
    alignItems: 'center',
    flexGrow: 1,
    maxWidth: '450px',
  },
  searchIcon: {
    position: 'absolute',
    left: '14px',
    color: 'var(--text-muted)',
  },
  searchInput: {
    paddingLeft: '44px',
    paddingRight: '36px',
    height: '42px',
  },
  clearSearchBtn: {
    position: 'absolute',
    right: '12px',
    background: 'none',
    border: 'none',
    color: 'var(--text-muted)',
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
  },
  actionButtons: {
    display: 'flex',
    gap: '12px',
    alignItems: 'center',
  },
  toggleGroup: {
    display: 'inline-flex',
    backgroundColor: '#f1f5f9',
    border: '1px solid var(--border-light)',
    borderRadius: '4px',
    padding: '2px',
  },
  toggleBtn: {
    background: 'none',
    border: 'none',
    padding: '6px 14px',
    fontSize: '0.85rem',
    fontWeight: '600',
    color: 'var(--text-secondary)',
    borderRadius: '3px',
    cursor: 'pointer',
    fontFamily: 'inherit',
    transition: 'all 0.15s ease',
  },
  toggleBtnActive: {
    backgroundColor: '#ffffff',
    color: 'var(--color-primary)',
    boxShadow: '0 1px 2px rgba(0, 0, 0, 0.05)',
  },
  filterPanel: {
    backgroundColor: '#f8fafc',
    border: '1px solid var(--border-light)',
    borderRadius: '6px',
    padding: '20px',
  },
  filterGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
    gap: '16px',
  },
  filterItem: {
    display: 'flex',
    flexDirection: 'column',
    gap: '6px',
  },
  filterActions: {
    display: 'flex',
    justifyContent: 'flex-end',
    marginTop: '16px',
    paddingTop: '12px',
    borderTop: '1px solid var(--border-light)',
  },
  dateInputWrapper: {
    position: 'relative',
    display: 'flex',
    alignItems: 'center',
  },
  dateIcon: {
    position: 'absolute',
    left: '12px',
    color: 'var(--text-muted)',
    pointerEvents: 'none',
  },
  dateInput: {
    paddingLeft: '36px',
  },
  tableResponsive: {
    overflowX: 'auto',
    borderRadius: '4px',
    border: '1px solid var(--border-light)',
  },
  table: {
    width: '100%',
    borderCollapse: 'collapse',
    fontSize: '0.88rem',
    textAlign: 'left',
  },
  th: {
    padding: '12px 16px',
    backgroundColor: '#f1f5f9',
    color: 'var(--text-primary)',
    fontWeight: '600',
  },
  thClickable: {
    padding: '12px 16px',
    backgroundColor: '#f1f5f9',
    color: 'var(--text-primary)',
    fontWeight: '600',
    cursor: 'pointer',
    userSelect: 'none',
    transition: 'color 0.15s ease',
  },
  sortIcon: {
    marginLeft: '6px',
    verticalAlign: 'middle',
    opacity: 0.5,
  },
  tr: {
    borderBottom: '1px solid var(--border-light)',
    transition: 'background-color 0.15s ease',
    backgroundColor: '#ffffff',
  },
  td: {
    padding: '12px 16px',
    verticalAlign: 'middle',
  },
  emptyTd: {
    padding: '40px',
    textAlign: 'center',
    color: 'var(--text-muted)',
    fontStyle: 'italic',
  },
  modePill: {
    display: 'inline-block',
    padding: '2px 8px',
    borderRadius: '4px',
    fontSize: '0.75rem',
    fontWeight: '700',
    border: '1px solid',
  },
  routeContainer: {
    display: 'flex',
    alignItems: 'center',
    gap: '6px',
  },
  countryLabel: {
    fontWeight: '600',
  },
  routeArrow: {
    color: 'var(--text-muted)',
    fontSize: '0.78rem',
  },
  deliveryDateCol: {
    display: 'flex',
    flexDirection: 'column',
    gap: '4px',
  },
  onTimeIndicator: {
    fontSize: '0.72rem',
    color: 'var(--color-success)',
    fontWeight: '700',
  },
  delayIndicator: {
    fontSize: '0.72rem',
    color: 'var(--color-danger)',
    fontWeight: '700',
    display: 'inline-flex',
    alignItems: 'center',
    gap: '2px',
  },
  costCol: {
    display: 'flex',
    flexDirection: 'column',
    gap: '2px',
  },
  usdText: {
    color: 'var(--text-primary)',
  },
  inrText: {
    color: 'var(--text-secondary)',
    fontSize: '0.8rem',
  },
  actionsCell: {
    display: 'flex',
    justifyContent: 'center',
    gap: '8px',
  },
  actionBtn: {
    background: 'none',
    border: '1px solid #e2e8f0',
    cursor: 'pointer',
    padding: '6px',
    borderRadius: '4px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    transition: 'background-color 0.15s ease',
  }
};
