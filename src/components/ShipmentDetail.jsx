import { 
  X, Calendar, ArrowRight, User, Package, Scale, 
  MapPin, Anchor, Landmark, ShieldCheck, DollarSign
} from 'lucide-react';
import { formatUSD, formatINR } from '../utils/exchangeRate';

export default function ShipmentDetail({ shipment, exchangeRate, onClose }) {
  if (!shipment) return null;

  // Cost items breakdown
  const costBreakdown = [
    { label: 'Sea Freight', value: parseFloat(shipment.sea_freight) || 0 },
    { label: 'Air Freight', value: parseFloat(shipment.air_freight) || 0 },
    { label: 'EXW Charges', value: parseFloat(shipment.exw_charges) || 0 },
    { label: 'Local Charges', value: parseFloat(shipment.local_charges) || 0 },
    { label: 'CHA Charges (Customs)', value: parseFloat(shipment.cha_charges) || 0 },
    { label: 'Transport Charges', value: parseFloat(shipment.transport_charges) || 0 },
    { label: 'Freight Forwarding', value: parseFloat(shipment.freight_forwarding_charges) || 0 },
  ];

  const totalCostUSD = costBreakdown.reduce((sum, item) => sum + item.value, 0);

  // Timeline Milestones
  // Order Placed / Picked Up / Departed / In Transit / Arrived / Reached / Delivered
  const milestones = [
    { label: 'Order Placed', statusKey: 'Order Placed', date: shipment.request_date },
    { label: 'Picked Up', statusKey: 'Picked Up', date: null }, // derived/status based
    { label: 'Departed', statusKey: 'Departed', date: shipment.vessel_departed_date },
    { label: 'In Transit', statusKey: 'In Transit', date: null },
    { label: 'Arrived', statusKey: 'Arrived', date: shipment.vessel_arrival_date },
    { label: 'Reached (Customs)', statusKey: 'Reached', date: null },
    { label: 'Delivered', statusKey: 'Delivered', date: shipment.shipment_received_factory_date }
  ];

  // Helper to determine status position
  const statusHierarchy = [
    'Order Placed',
    'Picked Up',
    'Departed',
    'In Transit',
    'Arrived',
    'Reached',
    'Delivered'
  ];

  const currentStatusIndex = statusHierarchy.indexOf(shipment.status);

  const getMilestoneState = (index, label) => {
    if (index < currentStatusIndex) return 'completed';
    if (index === currentStatusIndex) return 'active';
    return 'pending';
  };

  const formatDate = (dateStr) => {
    if (!dateStr) return '';
    return new Date(dateStr).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric'
    });
  };

  // Get dynamic dates for derived ones when completed/active
  const getMilestoneDate = (m, idx) => {
    if (m.date) return formatDate(m.date);
    
    // Derived dates based on status
    if (currentStatusIndex >= idx) {
      if (m.label === 'Picked Up' && shipment.request_date) {
        // Picked up approx 2 days after request
        const d = new Date(shipment.request_date);
        d.setDate(d.getDate() + 2);
        return formatDate(d);
      }
      if (m.label === 'Reached (Customs)' && shipment.vessel_arrival_date) {
        // Customs approx 2 days after arrival
        const d = new Date(shipment.vessel_arrival_date);
        d.setDate(d.getDate() + 2);
        return formatDate(d);
      }
    }
    return '';
  };

  return (
    <div className="modal-overlay">
      <div className="modal-content animate-fade-in" style={styles.modalWidth}>
        <div className="modal-header">
          <div style={styles.headerTitleArea}>
            <span style={styles.poBadge}>PO #{shipment.po_number}</span>
            <h2>Shipment Details & Timeline</h2>
          </div>
          <button onClick={onClose} className="close-btn">
            <X size={20} />
          </button>
        </div>

        <div className="modal-body" style={styles.modalBodyScroll}>
          {/* Main Info Blocks */}
          <div style={styles.infoGrid}>
            <div style={styles.infoCard}>
              <User size={16} color="var(--color-primary)" />
              <div style={styles.infoText}>
                <span style={styles.infoLabel}>Supplier</span>
                <span style={styles.infoValue}>{shipment.supplier_name}</span>
              </div>
            </div>

            <div style={styles.infoCard}>
              <Package size={16} color="var(--color-primary)" />
              <div style={styles.infoText}>
                <span style={styles.infoLabel}>Item Description</span>
                <span style={styles.infoValue}>{shipment.item_description}</span>
              </div>
            </div>

            <div style={styles.infoCard}>
              <Scale size={16} color="var(--color-primary)" />
              <div style={styles.infoText}>
                <span style={styles.infoLabel}>Gross Weight / Qty</span>
                <span style={styles.infoValue}>{shipment.gross_weight} kg / {shipment.quantity} units</span>
              </div>
            </div>

            <div style={styles.infoCard}>
              <MapPin size={16} color="var(--color-primary)" />
              <div style={styles.infoText}>
                <span style={styles.infoLabel}>Route (Origin ➔ Dest)</span>
                <span style={styles.infoValue}>{shipment.origin_country} ➔ {shipment.destination_country}</span>
              </div>
            </div>

            <div style={styles.infoCard}>
              <Anchor size={16} color="var(--color-primary)" />
              <div style={styles.infoText}>
                <span style={styles.infoLabel}>Ports (Load ➔ Unload)</span>
                <span style={styles.infoValue}>
                  {shipment.port_of_loading || 'N/A'} ➔ {shipment.port_of_destination || 'N/A'}
                </span>
              </div>
            </div>

            <div style={styles.infoCard}>
              <Landmark size={16} color="var(--color-primary)" />
              <div style={styles.infoText}>
                <span style={styles.infoLabel}>Incoterms / Mode</span>
                <span style={styles.infoValue}>{shipment.incoterms} / {shipment.mode}</span>
              </div>
            </div>
          </div>

          {/* Visual Tracking Progress Timeline */}
          <div style={styles.sectionTitleArea}>
            <ShieldCheck size={18} color="var(--color-primary)" />
            <h3 style={styles.sectionTitle}>Real-time Progress Timeline</h3>
          </div>

          <div className="tracker-timeline">
            {milestones.map((m, idx) => {
              const state = getMilestoneState(idx, m.label);
              return (
                <div key={idx} className={`tracker-step ${state}`}>
                  <div className="tracker-dot">
                    {idx + 1}
                  </div>
                  <span className="tracker-label">{m.label}</span>
                  <span className="tracker-date">{getMilestoneDate(m, idx)}</span>
                </div>
              );
            })}
          </div>

          {/* Cost Breakdown */}
          <div style={styles.sectionTitleArea}>
            <DollarSign size={18} color="var(--color-primary)" />
            <h3 style={styles.sectionTitle}>Financial Summary & Cost Breakdown</h3>
          </div>

          <div style={styles.costTableWrapper}>
            <table style={styles.costTable}>
              <thead>
                <tr>
                  <th>Charge Item</th>
                  <th style={{ textAlign: 'right' }}>Cost in USD</th>
                  <th style={{ textAlign: 'right' }}>Cost in INR (₹)</th>
                </tr>
              </thead>
              <tbody>
                {costBreakdown.map((item, idx) => (
                  <tr key={idx} style={item.value === 0 ? styles.zeroCostRow : styles.costRow}>
                    <td style={styles.costLabel}>{item.label}</td>
                    <td style={{ ...styles.costVal, textAlign: 'right' }}>
                      {formatUSD(item.value)}
                    </td>
                    <td style={{ ...styles.costVal, textAlign: 'right', color: 'var(--text-secondary)' }}>
                      {formatINR(item.value, exchangeRate)}
                    </td>
                  </tr>
                ))}
                <tr style={styles.totalRow}>
                  <td style={styles.totalLabel}>Total Shipment Cost</td>
                  <td style={{ ...styles.totalVal, textAlign: 'right' }}>
                    {formatUSD(totalCostUSD)}
                  </td>
                  <td style={{ ...styles.totalVal, textAlign: 'right', color: 'var(--color-primary)' }}>
                    {formatINR(totalCostUSD, exchangeRate)}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          {/* Lead Time / Delivery KPI Card */}
          <div style={styles.kpiPanel}>
            <div style={styles.kpiRow}>
              <div>
                <span style={styles.kpiLabel}>Request Date</span>
                <div style={styles.kpiValue}>{formatDate(shipment.request_date)}</div>
              </div>
              <ArrowRight size={18} color="var(--text-muted)" />
              <div>
                <span style={styles.kpiLabel}>Planned Expected Date</span>
                <div style={styles.kpiValue}>
                  {shipment.expected_delivery_date ? formatDate(shipment.expected_delivery_date) : 'N/A'}
                </div>
              </div>
              <ArrowRight size={18} color="var(--text-muted)" />
              <div>
                <span style={styles.kpiLabel}>Actual Delivery Date</span>
                <div style={styles.kpiValue}>
                  {shipment.shipment_received_factory_date 
                    ? formatDate(shipment.shipment_received_factory_date) 
                    : <span style={{ color: 'var(--color-warning)' }}>In Transit</span>}
                </div>
              </div>
            </div>
            
            {/* KPI Performance evaluation */}
            {shipment.status === 'Delivered' && shipment.shipment_received_factory_date && shipment.expected_delivery_date && (
              <div style={styles.kpiAlert}>
                {new Date(shipment.shipment_received_factory_date) <= new Date(shipment.expected_delivery_date) ? (
                  <div style={styles.onTimeAlert}>
                    ✓ This shipment was delivered <strong>ON TIME</strong> according to lead expectations.
                  </div>
                ) : (
                  <div style={styles.delayAlert}>
                    ⚠ This shipment was delivered with a delay of{' '}
                    <strong>
                      {Math.ceil(
                        (new Date(shipment.shipment_received_factory_date) - new Date(shipment.expected_delivery_date)) /
                          (1000 * 60 * 60 * 24)
                      )}{' '}
                      days
                    </strong>.
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        <div className="modal-footer">
          <button onClick={onClose} className="btn btn-secondary">
            Close View
          </button>
        </div>
      </div>
    </div>
  );
}

const styles = {
  modalWidth: {
    maxWidth: '850px',
  },
  modalBodyScroll: {
    maxHeight: '70vh',
    overflowY: 'auto',
  },
  headerTitleArea: {
    display: 'flex',
    alignItems: 'center',
    gap: '12px',
  },
  poBadge: {
    backgroundColor: 'rgba(30, 58, 138, 0.08)',
    color: 'var(--color-primary)',
    border: '1px solid #cbd5e1',
    padding: '4px 10px',
    borderRadius: '4px',
    fontSize: '0.8rem',
    fontWeight: '700',
  },
  infoGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
    gap: '16px',
    marginBottom: '28px',
  },
  infoCard: {
    display: 'flex',
    alignItems: 'flex-start',
    gap: '12px',
    padding: '16px',
    backgroundColor: '#f8fafc',
    border: '1px solid var(--border-light)',
    borderRadius: '4px',
  },
  infoText: {
    display: 'flex',
    flexDirection: 'column',
    gap: '4px',
  },
  infoLabel: {
    fontSize: '0.75rem',
    color: 'var(--text-muted)',
    textTransform: 'uppercase',
    letterSpacing: '0.05em',
  },
  infoValue: {
    fontSize: '0.92rem',
    fontWeight: '600',
    color: 'var(--text-primary)',
  },
  sectionTitleArea: {
    display: 'flex',
    alignItems: 'center',
    gap: '10px',
    marginBottom: '16px',
    borderBottom: '1px solid var(--border-light)',
    paddingBottom: '8px',
  },
  sectionTitle: {
    fontSize: '1rem',
    fontWeight: '600',
    color: 'var(--text-primary)',
  },
  costTableWrapper: {
    borderRadius: '4px',
    border: '1px solid var(--border-light)',
    overflow: 'hidden',
    marginBottom: '28px',
  },
  costTable: {
    width: '100%',
    borderCollapse: 'collapse',
    fontSize: '0.88rem',
  },
  costRow: {
    borderBottom: '1px solid var(--border-light)',
  },
  zeroCostRow: {
    borderBottom: '1px solid var(--border-light)',
    opacity: 0.45,
  },
  costLabel: {
    padding: '12px 16px',
    color: 'var(--text-secondary)',
  },
  costVal: {
    padding: '12px 16px',
    fontWeight: '600',
  },
  totalRow: {
    backgroundColor: '#f8fafc',
    borderTop: '1px solid #cbd5e1',
  },
  totalLabel: {
    padding: '16px',
    fontWeight: '700',
    fontSize: '0.95rem',
  },
  totalVal: {
    padding: '16px',
    fontWeight: '800',
    fontSize: '1rem',
  },
  kpiPanel: {
    backgroundColor: '#f8fafc',
    border: '1px solid var(--border-light)',
    borderRadius: '4px',
    padding: '20px',
    display: 'flex',
    flexDirection: 'column',
    gap: '16px',
  },
  kpiRow: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: '12px',
    flexWrap: 'wrap',
  },
  kpiLabel: {
    fontSize: '0.75rem',
    color: 'var(--text-muted)',
    textTransform: 'uppercase',
  },
  kpiValue: {
    fontSize: '0.95rem',
    fontWeight: '700',
    color: 'var(--text-primary)',
    marginTop: '2px',
  },
  kpiAlert: {
    borderTop: '1px solid var(--border-light)',
    paddingTop: '12px',
    fontSize: '0.85rem',
  },
  onTimeAlert: {
    color: 'var(--color-success)',
    fontWeight: '600',
  },
  delayAlert: {
    color: 'var(--color-danger)',
    fontWeight: '600',
  }
};
