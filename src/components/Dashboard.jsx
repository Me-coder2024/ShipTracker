import { useMemo } from 'react';
import { 
  ResponsiveContainer, AreaChart, Area, XAxis, YAxis, CartesianGrid, 
  Tooltip, Legend, PieChart, Pie, Cell, BarChart, Bar 
} from 'recharts';
import { 
  TrendingUp, Ship, DollarSign, Award, Clock, Navigation, AlertTriangle 
} from 'lucide-react';
import { formatUSD, formatINR, getExchangeRate } from '../utils/exchangeRate';

export default function Dashboard({ shipments, exchangeRate }) {
  
  const stats = useMemo(() => {
    const total = shipments.length;
    
    // Active Shipments (status is not Delivered)
    const active = shipments.filter(s => s.status !== 'Delivered').length;
    
    // Delivered Shipments
    const deliveredShipments = shipments.filter(s => s.status === 'Delivered');
    const totalDelivered = deliveredShipments.length;
    
    // On-Time Shipments
    // Actual Delivery Date (shipment_received_factory_date) <= Expected Delivery Date (expected_delivery_date)
    const onTimeShipments = deliveredShipments.filter(s => {
      if (!s.shipment_received_factory_date || !s.expected_delivery_date) return false;
      const actual = new Date(s.shipment_received_factory_date);
      const expected = new Date(s.expected_delivery_date);
      return actual <= expected;
    });
    
    const onTimeCount = onTimeShipments.length;
    const onTimePercentage = totalDelivered > 0 
      ? Math.round((onTimeCount / totalDelivered) * 100) 
      : 100; // Default to 100 if none delivered yet
      
    // Calculate total spend (sum of all charge fields)
    const totalSpendUSD = shipments.reduce((sum, s) => {
      const sea = parseFloat(s.sea_freight) || 0;
      const air = parseFloat(s.air_freight) || 0;
      const exw = parseFloat(s.exw_charges) || 0;
      const local = parseFloat(s.local_charges) || 0;
      const cha = parseFloat(s.cha_charges) || 0;
      const trans = parseFloat(s.transport_charges) || 0;
      const forward = parseFloat(s.freight_forwarding_charges) || 0;
      return sum + sea + air + exw + local + cha + trans + forward;
    }, 0);

    return {
      total,
      active,
      totalDelivered,
      onTimeCount,
      onTimePercentage,
      totalSpendUSD
    };
  }, [shipments]);

  // Chart Data: Shipments by Mode
  const modeData = useMemo(() => {
    const counts = { Air: 0, Sea: 0, Road: 0 };
    shipments.forEach(s => {
      if (counts[s.mode] !== undefined) {
        counts[s.mode]++;
      }
    });
    return Object.keys(counts).map(mode => ({
      name: mode,
      value: counts[mode]
    })).filter(d => d.value > 0);
  }, [shipments]);

  // Chart Data: Cost by Country (top 5 destination/origin countries)
  const countrySpendData = useMemo(() => {
    const spendByCountry = {};
    shipments.forEach(s => {
      const country = s.destination_country || s.origin_country || 'Unknown';
      const sea = parseFloat(s.sea_freight) || 0;
      const air = parseFloat(s.air_freight) || 0;
      const exw = parseFloat(s.exw_charges) || 0;
      const local = parseFloat(s.local_charges) || 0;
      const cha = parseFloat(s.cha_charges) || 0;
      const trans = parseFloat(s.transport_charges) || 0;
      const forward = parseFloat(s.freight_forwarding_charges) || 0;
      const cost = sea + air + exw + local + cha + trans + forward;
      
      spendByCountry[country] = (spendByCountry[country] || 0) + cost;
    });

    return Object.keys(spendByCountry)
      .map(name => ({
        name,
        USD: Math.round(spendByCountry[name]),
        INR: Math.round(spendByCountry[name] * exchangeRate)
      }))
      .sort((a, b) => b.USD - a.USD)
      .slice(0, 5);
  }, [shipments, exchangeRate]);

  // Chart Data: Monthly Spend Trend
  const monthlyTrendData = useMemo(() => {
    const monthlySpend = {};
    
    // Sort shipments by request date
    const sorted = [...shipments].sort((a, b) => new Date(a.request_date) - new Date(b.request_date));
    
    sorted.forEach(s => {
      if (!s.request_date) return;
      const date = new Date(s.request_date);
      const monthYear = date.toLocaleDateString('en-US', { month: 'short', year: '2-digit' });
      
      const sea = parseFloat(s.sea_freight) || 0;
      const air = parseFloat(s.air_freight) || 0;
      const exw = parseFloat(s.exw_charges) || 0;
      const local = parseFloat(s.local_charges) || 0;
      const cha = parseFloat(s.cha_charges) || 0;
      const trans = parseFloat(s.transport_charges) || 0;
      const forward = parseFloat(s.freight_forwarding_charges) || 0;
      const cost = sea + air + exw + local + cha + trans + forward;

      monthlySpend[monthYear] = (monthlySpend[monthYear] || 0) + cost;
    });

    return Object.keys(monthlySpend).map(month => ({
      month,
      USD: Math.round(monthlySpend[month]),
      INR: Math.round(monthlySpend[month] * exchangeRate)
    }));
  }, [shipments, exchangeRate]);

  // Chart Data: Spend by Supplier (top 5 suppliers)
  const supplierSpendData = useMemo(() => {
    const spendBySupplier = {};
    shipments.forEach(s => {
      const supplier = s.supplier_name || 'Unknown';
      const sea = parseFloat(s.sea_freight) || 0;
      const air = parseFloat(s.air_freight) || 0;
      const exw = parseFloat(s.exw_charges) || 0;
      const local = parseFloat(s.local_charges) || 0;
      const cha = parseFloat(s.cha_charges) || 0;
      const trans = parseFloat(s.transport_charges) || 0;
      const forward = parseFloat(s.freight_forwarding_charges) || 0;
      const cost = sea + air + exw + local + cha + trans + forward;
      
      spendBySupplier[supplier] = (spendBySupplier[supplier] || 0) + cost;
    });

    return Object.keys(spendBySupplier)
      .map(name => ({
        name,
        USD: Math.round(spendBySupplier[name]),
        INR: Math.round(spendBySupplier[name] * exchangeRate)
      }))
      .sort((a, b) => b.USD - a.USD)
      .slice(0, 5);
  }, [shipments, exchangeRate]);

  const PIE_COLORS = ['#1e3a8a', '#475569', '#3b82f6'];

  const customTooltip = ({ active, payload, label }) => {
    if (active && payload && payload.length) {
      return (
        <div style={styles.tooltip} className="glass-panel">
          <p style={styles.tooltipLabel}>{label || payload[0].name}</p>
          {payload.map((p, idx) => (
            <p key={idx} style={{ color: '#334155', fontSize: '0.85rem', margin: '4px 0' }}>
              {p.name}: {p.name === 'INR' ? formatINR(p.value / exchangeRate, exchangeRate) : formatUSD(p.value)}
            </p>
          ))}
        </div>
      );
    }
    return null;
  };

  return (
    <div style={styles.container}>
      {/* Metric Cards Row */}
      <div className="dashboard-grid">
        <div className="glass-panel" style={styles.card}>
          <div style={styles.cardHeader}>
            <span style={styles.cardTitle}>Total Logistics Spend</span>
            <DollarSign size={20} color="#1e3a8a" />
          </div>
          <div style={styles.cardValueContainer}>
            <div style={styles.cardMainVal}>{formatUSD(stats.totalSpendUSD)}</div>
            <div style={styles.cardSubVal}>{formatINR(stats.totalSpendUSD, exchangeRate)}</div>
          </div>
          <span style={styles.cardFooter}>Converted at 1 USD = ₹{exchangeRate.toFixed(2)}</span>
        </div>

        <div className="glass-panel" style={styles.card}>
          <div style={styles.cardHeader}>
            <span style={styles.cardTitle}>On-Time Delivery %</span>
            <Award size={20} color="#10b981" />
          </div>
          <div style={styles.cardValueContainer}>
            <div style={{ ...styles.cardMainVal, color: stats.onTimePercentage >= 85 ? 'var(--color-success)' : 'var(--color-warning)' }}>
              {stats.onTimePercentage}%
            </div>
            <div style={styles.cardSubText}>
              {stats.onTimeCount} of {stats.totalDelivered} shipments on time
            </div>
          </div>
          <span style={styles.cardFooter}>Target performance: 90%</span>
        </div>

        <div className="glass-panel" style={styles.card}>
          <div style={styles.cardHeader}>
            <span style={styles.cardTitle}>Active Shipments</span>
            <Navigation size={20} color="#3b82f6" />
          </div>
          <div style={styles.cardValueContainer}>
            <div style={styles.cardMainVal}>{stats.active}</div>
            <div style={styles.cardSubText}>
              In transit / clearance pipeline
            </div>
          </div>
          <span style={styles.cardFooter}>Total logged: {stats.total}</span>
        </div>

        <div className="glass-panel" style={styles.card}>
          <div style={styles.cardHeader}>
            <span style={styles.cardTitle}>Exchange Rate Mode</span>
            <Clock size={20} color="#475569" />
          </div>
          <div style={styles.cardValueContainer}>
            <div style={{ ...styles.cardMainVal, fontSize: '1.5rem', marginTop: '10px' }}>
              1 USD = ₹{exchangeRate.toFixed(2)}
            </div>
            <div style={{ ...styles.cardSubText, color: 'var(--color-primary)' }}>
              Using dynamic live rates
            </div>
          </div>
          <span style={styles.cardFooter}>Auto-refreshed on page load</span>
        </div>
      </div>

      {/* Visual Charts Section */}
      <div style={styles.chartsGrid}>
        
        {/* Monthly Spend Area Chart */}
        <div className="glass-panel" style={styles.chartCard}>
          <h3 style={styles.chartTitle}>Logistics Spend Trend</h3>
          <div style={styles.chartContainer}>
            {monthlyTrendData.length > 0 ? (
              <ResponsiveContainer width="100%" height={260}>
                <AreaChart data={monthlyTrendData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="month" stroke="var(--text-muted)" fontSize={11} />
                  <YAxis stroke="var(--text-muted)" fontSize={11} tickFormatter={(v) => `$${v}`} />
                  <Tooltip content={customTooltip} />
                  <Area type="monotone" dataKey="USD" stroke="#1e3a8a" strokeWidth={2} fill="#e2e8f0" fillOpacity={0.3} />
                </AreaChart>
              </ResponsiveContainer>
            ) : (
              <div style={styles.noData}>No shipment spend logged yet.</div>
            )}
          </div>
        </div>

        {/* Spend by Supplier Bar Chart */}
        <div className="glass-panel" style={styles.chartCard}>
          <h3 style={styles.chartTitle}>Top 5 Suppliers Spend</h3>
          <div style={styles.chartContainer}>
            {supplierSpendData.length > 0 ? (
              <ResponsiveContainer width="100%" height={260}>
                <BarChart data={supplierSpendData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="name" stroke="var(--text-muted)" fontSize={10} tickFormatter={(v) => v.length > 10 ? v.substring(0, 10) + '...' : v} />
                  <YAxis stroke="var(--text-muted)" fontSize={11} tickFormatter={(v) => `$${v}`} />
                  <Tooltip content={customTooltip} />
                  <Bar dataKey="USD" fill="#1e3a8a">
                    {supplierSpendData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={index % 2 === 0 ? '#1e3a8a' : '#475569'} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div style={styles.noData}>No shipment spend logged yet.</div>
            )}
          </div>
        </div>

        {/* Spend by Country Bar Chart */}
        <div className="glass-panel" style={styles.chartCard}>
          <h3 style={styles.chartTitle}>Spend by Destination Country</h3>
          <div style={styles.chartContainer}>
            {countrySpendData.length > 0 ? (
              <ResponsiveContainer width="100%" height={260}>
                <BarChart data={countrySpendData} layout="vertical" margin={{ top: 10, right: 10, left: 10, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis type="number" stroke="var(--text-muted)" fontSize={11} tickFormatter={(v) => `$${v}`} />
                  <YAxis dataKey="name" type="category" stroke="var(--text-muted)" fontSize={11} width={80} />
                  <Tooltip content={customTooltip} />
                  <Bar dataKey="USD" fill="#3b82f6" />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div style={styles.noData}>No shipment spend logged yet.</div>
            )}
          </div>
        </div>

        {/* Shipments by Mode Pie Chart */}
        <div className="glass-panel" style={styles.chartCard}>
          <h3 style={styles.chartTitle}>Shipment Modes</h3>
          <div style={styles.chartContainerMode}>
            {modeData.length > 0 ? (
              <>
                <div style={{ flex: 1.2 }}>
                  <ResponsiveContainer width="100%" height={240}>
                    <PieChart>
                      <Pie
                        data={modeData}
                        cx="50%"
                        cy="50%"
                        innerRadius={60}
                        outerRadius={80}
                        paddingAngle={5}
                        dataKey="value"
                      >
                        {modeData.map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={PIE_COLORS[index % PIE_COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
                <div style={styles.legendContainer}>
                  {modeData.map((entry, index) => (
                    <div key={entry.name} style={styles.legendItem}>
                      <span style={{ 
                        ...styles.legendColorDot, 
                        backgroundColor: PIE_COLORS[index % PIE_COLORS.length] 
                      }}></span>
                      <div style={styles.legendText}>
                        <span style={styles.legendName}>{entry.name}</span>
                        <span style={styles.legendVal}>
                          {entry.value} ({Math.round((entry.value / stats.total) * 100)}%)
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </>
            ) : (
              <div style={styles.noData}>No shipments logged yet.</div>
            )}
          </div>
        </div>

      </div>
    </div>
  );
}

const styles = {
  container: {
    display: 'flex',
    flexDirection: 'column',
    gap: '24px',
  },
  card: {
    padding: '24px',
    display: 'flex',
    flexDirection: 'column',
    justifyContent: 'space-between',
    minHeight: '150px',
  },
  cardHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: '12px',
  },
  cardTitle: {
    fontSize: '0.88rem',
    fontWeight: '600',
    color: 'var(--text-secondary)',
    letterSpacing: '0.02em',
  },
  cardValueContainer: {
    display: 'flex',
    flexDirection: 'column',
    gap: '4px',
    flexGrow: 1,
    justifyContent: 'center',
  },
  cardMainVal: {
    fontSize: '2.1rem',
    fontWeight: '800',
    color: 'var(--text-primary)',
    lineHeight: '1.2',
  },
  cardSubVal: {
    fontSize: '1rem',
    fontWeight: '600',
    color: 'var(--text-secondary)',
  },
  cardSubText: {
    fontSize: '0.85rem',
    color: 'var(--text-muted)',
    fontWeight: '500',
  },
  cardFooter: {
    fontSize: '0.72rem',
    color: 'var(--text-muted)',
    marginTop: '12px',
    borderTop: '1px solid var(--border-light)',
    paddingTop: '8px',
  },
  chartsGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
    gap: '24px',
  },
  chartCard: {
    padding: '24px',
    display: 'flex',
    flexDirection: 'column',
    gap: '16px',
    minHeight: '340px',
  },
  chartTitle: {
    fontSize: '1.1rem',
    fontWeight: '600',
    color: 'var(--text-primary)',
  },
  chartContainer: {
    flexGrow: 1,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: '260px',
  },
  chartContainerMode: {
    flexGrow: 1,
    display: 'flex',
    alignItems: 'center',
    gap: '20px',
    minHeight: '260px',
  },
  noData: {
    color: 'var(--text-muted)',
    fontSize: '0.9rem',
    fontStyle: 'italic',
  },
  tooltip: {
    padding: '12px',
    background: '#ffffff',
    border: '1px solid var(--border-light)',
    borderRadius: '4px',
    boxShadow: '0 2px 8px rgba(0,0,0,0.1)',
  },
  tooltipLabel: {
    fontWeight: '700',
    fontSize: '0.88rem',
    marginBottom: '6px',
    color: '#0f172a',
  },
  legendContainer: {
    display: 'flex',
    flexDirection: 'column',
    gap: '12px',
    flex: 0.8,
  },
  legendItem: {
    display: 'flex',
    alignItems: 'center',
    gap: '10px',
  },
  legendColorDot: {
    width: '10px',
    height: '10px',
    borderRadius: '50%',
    flexShrink: 0,
  },
  legendText: {
    display: 'flex',
    flexDirection: 'column',
  },
  legendName: {
    fontSize: '0.85rem',
    fontWeight: '600',
    color: 'var(--text-primary)',
  },
  legendVal: {
    fontSize: '0.75rem',
    color: 'var(--text-muted)',
  }
};
