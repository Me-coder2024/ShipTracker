import { useState, useMemo } from 'react';
import { 
  ResponsiveContainer, AreaChart, Area, XAxis, YAxis, CartesianGrid, 
  Tooltip, Legend, PieChart, Pie, Cell, BarChart, Bar, ReferenceLine 
} from 'recharts';
import { 
  TrendingUp, Ship, DollarSign, Award, Clock, Navigation, AlertTriangle,
  Plane, Truck, Filter, CheckCircle2, ShieldCheck, Scale, Compass, Anchor
} from 'lucide-react';
import { formatUSD, formatINR } from '../utils/exchangeRate';

// Standard Light Mode ERP Color Palette
const COLORS = ['#1e3a8a', '#0284c7', '#10b981', '#f59e0b', '#8b5cf6', '#ec4899', '#64748b'];

export default function Dashboard({ shipments = [], exchangeRate }) {
  const [selectedMode, setSelectedMode] = useState('All');

  // Filter shipments based on selected transit mode
  const filteredShipments = useMemo(() => {
    if (selectedMode === 'All') return shipments;
    return shipments.filter(s => {
      const m = (s.mode || '').toLowerCase();
      if (selectedMode === 'Air') return m === 'air';
      if (selectedMode === 'Sea') return m === 'sea';
      if (selectedMode === 'Road') return m === 'road' || m === 'land';
      return true;
    });
  }, [shipments, selectedMode]);

  // Overall KPI Summary Statistics
  const stats = useMemo(() => {
    const total = filteredShipments.length;
    const active = filteredShipments.filter(s => s.status !== 'Delivered').length;
    const deliveredShipments = filteredShipments.filter(s => s.status === 'Delivered');
    const totalDelivered = deliveredShipments.length;
    
    // On-Time Shipments calculation (actual factory arrival <= expected delivery date)
    const onTimeShipments = deliveredShipments.filter(s => {
      if (!s.shipment_received_factory_date || !s.expected_delivery_date) return true;
      return new Date(s.shipment_received_factory_date) <= new Date(s.expected_delivery_date);
    });
    
    const onTimeCount = onTimeShipments.length;
    const onTimePercentage = totalDelivered > 0 
      ? Math.round((onTimeCount / totalDelivered) * 100) 
      : 100;
      
    // Total spend sum
    const totalSpendUSD = filteredShipments.reduce((sum, s) => {
      const sea = parseFloat(s.sea_freight) || 0;
      const air = parseFloat(s.air_freight) || 0;
      const exw = parseFloat(s.exw_charges) || 0;
      const local = parseFloat(s.local_charges) || 0;
      const cha = parseFloat(s.cha_charges) || 0;
      const trans = parseFloat(s.transport_charges) || 0;
      const forward = parseFloat(s.freight_forwarding_charges) || 0;
      return sum + sea + air + exw + local + cha + trans + forward;
    }, 0);

    // Total gross weight
    const totalGrossWeight = filteredShipments.reduce((sum, s) => sum + (parseFloat(s.gross_weight) || 0), 0);

    // Lead times average (days from request date or pickup date to factory arrival)
    let leadTimeDaysSum = 0;
    let leadTimeCount = 0;
    deliveredShipments.forEach(s => {
      if (s.request_date && s.shipment_received_factory_date) {
        const start = new Date(s.request_date);
        const end = new Date(s.shipment_received_factory_date);
        const diffDays = Math.max(1, Math.round((end - start) / (1000 * 60 * 60 * 24)));
        leadTimeDaysSum += diffDays;
        leadTimeCount++;
      }
    });
    const avgLeadTime = leadTimeCount > 0 ? Math.round(leadTimeDaysSum / leadTimeCount) : 0;

    return {
      total,
      active,
      totalDelivered,
      onTimeCount,
      onTimePercentage,
      totalSpendUSD,
      totalGrossWeight,
      avgLeadTime
    };
  }, [filteredShipments]);

  // 1. Air vs Sea vs Road Spend Comparison
  const modeSpendData = useMemo(() => {
    const spendMap = { Air: 0, Sea: 0, Road: 0 };
    filteredShipments.forEach(s => {
      const m = s.mode === 'Air' ? 'Air' : (s.mode === 'Road' || s.mode === 'Land') ? 'Road' : 'Sea';
      const cost = (parseFloat(s.sea_freight)||0) + (parseFloat(s.air_freight)||0) +
                   (parseFloat(s.exw_charges)||0) + (parseFloat(s.local_charges)||0) +
                   (parseFloat(s.cha_charges)||0) + (parseFloat(s.transport_charges)||0) +
                   (parseFloat(s.freight_forwarding_charges)||0);
      spendMap[m] += cost;
    });
    return Object.keys(spendMap).map(mode => ({
      name: mode,
      USD: Math.round(spendMap[mode]),
      INR: Math.round(spendMap[mode] * exchangeRate)
    }));
  }, [filteredShipments, exchangeRate]);

  // 2. On-Time Delivery Performance % by Mode
  const onTimeByModeData = useMemo(() => {
    const modeStats = {
      Air: { total: 0, onTime: 0 },
      Sea: { total: 0, onTime: 0 },
      Road: { total: 0, onTime: 0 }
    };
    filteredShipments.forEach(s => {
      const m = s.mode === 'Air' ? 'Air' : (s.mode === 'Road' || s.mode === 'Land') ? 'Road' : 'Sea';
      if (s.status === 'Delivered') {
        modeStats[m].total++;
        if (!s.shipment_received_factory_date || !s.expected_delivery_date || 
            new Date(s.shipment_received_factory_date) <= new Date(s.expected_delivery_date)) {
          modeStats[m].onTime++;
        }
      }
    });
    return Object.keys(modeStats).map(mode => {
      const t = modeStats[mode].total;
      const rate = t > 0 ? Math.round((modeStats[mode].onTime / t) * 100) : 100;
      return { name: mode, rate, deliveredCount: t };
    });
  }, [filteredShipments]);

  // 3. Shipment Status Distribution
  const statusData = useMemo(() => {
    const counts = {};
    filteredShipments.forEach(s => {
      const st = s.status || 'Order Placed';
      counts[st] = (counts[st] || 0) + 1;
    });
    return Object.keys(counts).map(status => ({
      name: status,
      value: counts[status]
    }));
  }, [filteredShipments]);

  // 4. Monthly Spend Trend
  const monthlyTrendData = useMemo(() => {
    const monthlySpend = {};
    const sorted = [...filteredShipments].sort((a, b) => new Date(a.request_date) - new Date(b.request_date));
    sorted.forEach(s => {
      if (!s.request_date) return;
      const date = new Date(s.request_date);
      const monthYear = date.toLocaleDateString('en-US', { month: 'short', year: '2-digit' });
      const cost = (parseFloat(s.sea_freight)||0) + (parseFloat(s.air_freight)||0) +
                   (parseFloat(s.exw_charges)||0) + (parseFloat(s.local_charges)||0) +
                   (parseFloat(s.cha_charges)||0) + (parseFloat(s.transport_charges)||0) +
                   (parseFloat(s.freight_forwarding_charges)||0);
      monthlySpend[monthYear] = (monthlySpend[monthYear] || 0) + cost;
    });
    return Object.keys(monthlySpend).map(month => ({
      month,
      USD: Math.round(monthlySpend[month]),
      INR: Math.round(monthlySpend[month] * exchangeRate)
    }));
  }, [filteredShipments, exchangeRate]);

  // 5. Top 5 Suppliers by Spend
  const supplierSpendData = useMemo(() => {
    const map = {};
    filteredShipments.forEach(s => {
      const name = s.supplier_name || 'Unassigned';
      const cost = (parseFloat(s.sea_freight)||0) + (parseFloat(s.air_freight)||0) +
                   (parseFloat(s.exw_charges)||0) + (parseFloat(s.local_charges)||0) +
                   (parseFloat(s.cha_charges)||0) + (parseFloat(s.transport_charges)||0) +
                   (parseFloat(s.freight_forwarding_charges)||0);
      map[name] = (map[name] || 0) + cost;
    });
    return Object.keys(map)
      .map(name => ({ name: name.length > 18 ? name.substring(0, 16) + '...' : name, USD: Math.round(map[name]) }))
      .sort((a, b) => b.USD - a.USD)
      .slice(0, 5);
  }, [filteredShipments]);

  // 6. Spend Breakdown by Charge Type
  const chargesBreakdownData = useMemo(() => {
    const sums = {
      'Air Freight': 0,
      'Sea Freight': 0,
      'EXW Charges': 0,
      'Freight Forwarding': 0,
      'Transport Charges': 0,
      'CHA Charges': 0,
      'Local Charges': 0
    };
    filteredShipments.forEach(s => {
      sums['Air Freight'] += parseFloat(s.air_freight) || 0;
      sums['Sea Freight'] += parseFloat(s.sea_freight) || 0;
      sums['EXW Charges'] += parseFloat(s.exw_charges) || 0;
      sums['Freight Forwarding'] += parseFloat(s.freight_forwarding_charges) || 0;
      sums['Transport Charges'] += parseFloat(s.transport_charges) || 0;
      sums['CHA Charges'] += parseFloat(s.cha_charges) || 0;
      sums['Local Charges'] += parseFloat(s.local_charges) || 0;
    });
    return Object.keys(sums)
      .map(name => ({ name, value: Math.round(sums[name]) }))
      .filter(d => d.value > 0);
  }, [filteredShipments]);

  // 7. Cargo Weight Distribution (Gross Weight KG)
  const weightDistData = useMemo(() => {
    const bins = { '< 100 kg': 0, '100-500 kg': 0, '500-2,000 kg': 0, '> 2,000 kg': 0 };
    filteredShipments.forEach(s => {
      const w = parseFloat(s.gross_weight) || 0;
      if (w < 100) bins['< 100 kg']++;
      else if (w <= 500) bins['100-500 kg']++;
      else if (w <= 2000) bins['500-2,000 kg']++;
      else bins['> 2,000 kg']++;
    });
    return Object.keys(bins).map(range => ({ name: range, Shipments: bins[range] }));
  }, [filteredShipments]);

  // 8. Spend by Origin Country
  const originCountryData = useMemo(() => {
    const map = {};
    filteredShipments.forEach(s => {
      const c = s.origin_country || 'Unknown';
      const cost = (parseFloat(s.sea_freight)||0) + (parseFloat(s.air_freight)||0) +
                   (parseFloat(s.exw_charges)||0) + (parseFloat(s.local_charges)||0) +
                   (parseFloat(s.cha_charges)||0) + (parseFloat(s.transport_charges)||0) +
                   (parseFloat(s.freight_forwarding_charges)||0);
      map[c] = (map[c] || 0) + cost;
    });
    return Object.keys(map)
      .map(c => ({ name: c, USD: Math.round(map[c]) }))
      .sort((a, b) => b.USD - a.USD)
      .slice(0, 6);
  }, [filteredShipments]);

  // 9. Average Transit Lead Time by Mode
  const leadTimeByModeData = useMemo(() => {
    const leadMap = {
      Air: { sumDays: 0, count: 0 },
      Sea: { sumDays: 0, count: 0 },
      Road: { sumDays: 0, count: 0 }
    };
    filteredShipments.forEach(s => {
      const m = s.mode === 'Air' ? 'Air' : (s.mode === 'Road' || s.mode === 'Land') ? 'Road' : 'Sea';
      if (s.request_date && s.shipment_received_factory_date) {
        const diff = Math.max(1, Math.round((new Date(s.shipment_received_factory_date) - new Date(s.request_date)) / (1000 * 60 * 60 * 24)));
        leadMap[m].sumDays += diff;
        leadMap[m].count++;
      }
    });
    return Object.keys(leadMap).map(mode => ({
      name: mode,
      avgDays: leadMap[mode].count > 0 ? Math.round(leadMap[mode].sumDays / leadMap[mode].count) : 0
    }));
  }, [filteredShipments]);

  // 10. On-Time vs Delayed Shipment Volume Trend
  const onTimeVsDelayedData = useMemo(() => {
    const monthlyMap = {};
    const sorted = [...filteredShipments].sort((a, b) => new Date(a.request_date) - new Date(b.request_date));
    sorted.forEach(s => {
      if (!s.request_date) return;
      const monthYear = new Date(s.request_date).toLocaleDateString('en-US', { month: 'short', year: '2-digit' });
      if (!monthlyMap[monthYear]) monthlyMap[monthYear] = { month: monthYear, OnTime: 0, Delayed: 0 };
      
      if (s.status === 'Delivered' && s.shipment_received_factory_date && s.expected_delivery_date) {
        if (new Date(s.shipment_received_factory_date) <= new Date(s.expected_delivery_date)) {
          monthlyMap[monthYear].OnTime++;
        } else {
          monthlyMap[monthYear].Delayed++;
        }
      } else {
        monthlyMap[monthYear].OnTime++;
      }
    });
    return Object.values(monthlyMap);
  }, [filteredShipments]);

  // 11. Port of Destination Traffic
  const portTrafficData = useMemo(() => {
    const map = {};
    filteredShipments.forEach(s => {
      const pod = s.port_of_destination || 'NHAVASHEVA';
      map[pod] = (map[pod] || 0) + 1;
    });
    return Object.keys(map).map(port => ({ name: port, value: map[port] })).slice(0, 5);
  }, [filteredShipments]);

  // 12. Incoterms Volume Breakdown
  const incotermsData = useMemo(() => {
    const map = {};
    filteredShipments.forEach(s => {
      const inco = s.incoterms || 'EXWORK';
      map[inco] = (map[inco] || 0) + 1;
    });
    return Object.keys(map).map(inco => ({ name: inco, Count: map[inco] }));
  }, [filteredShipments]);

  // Tooltip Style
  const customTooltipStyle = {
    backgroundColor: '#ffffff',
    border: '1px solid var(--border-light)',
    borderRadius: '4px',
    color: '#0f172a',
    fontSize: '0.82rem',
    boxShadow: '0 2px 8px rgba(0,0,0,0.08)'
  };

  return (
    <div style={styles.container}>
      {/* Top Filter Bar */}
      <div style={styles.filterBar}>
        <div style={styles.filterTitleGroup}>
          <Filter size={18} color="var(--color-primary)" />
          <span style={styles.filterLabel}>Filter Dashboard by Mode:</span>
        </div>
        <div style={styles.filterBtnGroup}>
          {['All', 'Air', 'Sea', 'Road'].map(m => (
            <button
              key={m}
              onClick={() => setSelectedMode(m)}
              className={`btn ${selectedMode === m ? 'btn-primary' : 'btn-secondary'}`}
              style={{ padding: '6px 14px', fontSize: '0.82rem' }}
            >
              {m === 'Air' && <Plane size={14} />}
              {m === 'Sea' && <Ship size={14} />}
              {m === 'Road' && <Truck size={14} />}
              {m === 'All' && <Navigation size={14} />}
              {m === 'All' ? 'All Modes' : m}
            </button>
          ))}
        </div>
      </div>

      {/* KPI Cards Header Grid */}
      <div className="dashboard-grid">
        {/* KPI 1 */}
        <div className="glass-panel" style={styles.kpiCard}>
          <div style={styles.kpiHeader}>
            <span style={styles.kpiTitle}>Total Logistics Spend</span>
            <DollarSign size={20} color="var(--color-primary)" />
          </div>
          <div style={styles.kpiValue}>{formatUSD(stats.totalSpendUSD)}</div>
          <div style={styles.kpiSubValue}>{formatINR(stats.totalSpendUSD * exchangeRate)}</div>
          <div style={styles.kpiFooter}>Converted at 1 USD = ₹{exchangeRate.toFixed(2)}</div>
        </div>

        {/* KPI 2 */}
        <div className="glass-panel" style={styles.kpiCard}>
          <div style={styles.kpiHeader}>
            <span style={styles.kpiTitle}>On-Time Delivery Rate</span>
            <Award size={20} color="var(--color-success)" />
          </div>
          <div style={{ ...styles.kpiValue, color: stats.onTimePercentage >= 90 ? 'var(--color-success)' : 'var(--color-warning)' }}>
            {stats.onTimePercentage}%
          </div>
          <div style={styles.kpiSubValue}>{stats.onTimeCount} of {stats.totalDelivered} shipments on time</div>
          <div style={styles.kpiFooter}>Target performance: 90%</div>
        </div>

        {/* KPI 3 */}
        <div className="glass-panel" style={styles.kpiCard}>
          <div style={styles.kpiHeader}>
            <span style={styles.kpiTitle}>Active Pipeline</span>
            <Clock size={20} color="var(--color-warning)" />
          </div>
          <div style={styles.kpiValue}>{stats.active}</div>
          <div style={styles.kpiSubValue}>Shipments in transit / clearance</div>
          <div style={styles.kpiFooter}>Total logged: {stats.total}</div>
        </div>

        {/* KPI 4 */}
        <div className="glass-panel" style={styles.kpiCard}>
          <div style={styles.kpiHeader}>
            <span style={styles.kpiTitle}>Total Cargo Weight</span>
            <Scale size={20} color="var(--color-secondary)" />
          </div>
          <div style={styles.kpiValue}>{stats.totalGrossWeight.toLocaleString()} <span style={{fontSize: '0.9rem', fontWeight: '500'}}>kg</span></div>
          <div style={styles.kpiSubValue}>Average Lead Time: <strong>{stats.avgLeadTime} days</strong></div>
          <div style={styles.kpiFooter}>Gross weight across selected filter</div>
        </div>
      </div>

      {/* 12 Visualizations Grid */}
      <div style={styles.chartsGrid}>
        
        {/* Chart 1: Air vs Sea vs Road Spend */}
        <div className="glass-panel" style={styles.chartCard}>
          <div style={styles.chartHeader}>
            <span style={styles.chartTitle}>1. Air vs Sea vs Road Spend ($)</span>
            <Plane size={18} color="var(--color-primary)" />
          </div>
          <div style={styles.chartBody}>
            <ResponsiveContainer width="100%" height={260}>
              <BarChart data={modeSpendData} margin={{ top: 10, right: 10, left: 10, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="name" stroke="#64748b" fontSize={12} />
                <YAxis stroke="#64748b" fontSize={12} tickFormatter={v => `$${(v/1000).toFixed(0)}k`} />
                <Tooltip contentStyle={customTooltipStyle} formatter={(val) => [`$${val.toLocaleString()}`, 'Total Spend']} />
                <Bar dataKey="USD" fill="#1e3a8a" radius={[4, 4, 0, 0]} name="Spend ($)" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Chart 2: On-Time Delivery % by Mode */}
        <div className="glass-panel" style={styles.chartCard}>
          <div style={styles.chartHeader}>
            <span style={styles.chartTitle}>2. On-Time Delivery Compliance (%)</span>
            <ShieldCheck size={18} color="var(--color-success)" />
          </div>
          <div style={styles.chartBody}>
            <ResponsiveContainer width="100%" height={260}>
              <BarChart data={onTimeByModeData} margin={{ top: 10, right: 10, left: 10, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="name" stroke="#64748b" fontSize={12} />
                <YAxis domain={[0, 100]} stroke="#64748b" fontSize={12} tickFormatter={v => `${v}%`} />
                <Tooltip contentStyle={customTooltipStyle} formatter={(val) => [`${val}%`, 'On-Time Rate']} />
                <ReferenceLine y={90} stroke="#ef4444" strokeDasharray="3 3" label={{ value: 'Target 90%', fill: '#ef4444', fontSize: 11 }} />
                <Bar dataKey="rate" fill="#10b981" radius={[4, 4, 0, 0]} name="Compliance %" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Chart 3: Shipment Status Distribution */}
        <div className="glass-panel" style={styles.chartCard}>
          <div style={styles.chartHeader}>
            <span style={styles.chartTitle}>3. Shipment Milestone Status</span>
            <CheckCircle2 size={18} color="var(--color-secondary)" />
          </div>
          <div style={styles.chartBody}>
            <ResponsiveContainer width="100%" height={260}>
              <PieChart>
                <Pie data={statusData} dataKey="value" nameKey="name" innerRadius={45} outerRadius={85} paddingAngle={2}>
                  {statusData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip contentStyle={customTooltipStyle} />
                <Legend iconType="circle" wrapperStyle={{ fontSize: '0.78rem' }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Chart 4: Monthly Spend Trend */}
        <div className="glass-panel" style={styles.chartCard}>
          <div style={styles.chartHeader}>
            <span style={styles.chartTitle}>4. Monthly Freight Spend Trend</span>
            <TrendingUp size={18} color="var(--color-primary)" />
          </div>
          <div style={styles.chartBody}>
            <ResponsiveContainer width="100%" height={260}>
              <AreaChart data={monthlyTrendData} margin={{ top: 10, right: 10, left: 10, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="month" stroke="#64748b" fontSize={12} />
                <YAxis stroke="#64748b" fontSize={12} tickFormatter={v => `$${(v/1000).toFixed(0)}k`} />
                <Tooltip contentStyle={customTooltipStyle} formatter={(val) => [`$${val.toLocaleString()}`, 'Monthly Spend']} />
                <Area type="monotone" dataKey="USD" stroke="#1e3a8a" fill="#3b82f6" fillOpacity={0.15} strokeWidth={2} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Chart 5: Top 5 Suppliers by Spend */}
        <div className="glass-panel" style={styles.chartCard}>
          <div style={styles.chartHeader}>
            <span style={styles.chartTitle}>5. Top 5 Suppliers by Spend ($)</span>
            <DollarSign size={18} color="var(--color-primary)" />
          </div>
          <div style={styles.chartBody}>
            <ResponsiveContainer width="100%" height={260}>
              <BarChart layout="vertical" data={supplierSpendData} margin={{ top: 5, right: 20, left: 40, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis type="number" stroke="#64748b" fontSize={11} tickFormatter={v => `$${(v/1000).toFixed(0)}k`} />
                <YAxis type="category" dataKey="name" stroke="#64748b" fontSize={11} width={100} />
                <Tooltip contentStyle={customTooltipStyle} formatter={(val) => [`$${val.toLocaleString()}`, 'Spend']} />
                <Bar dataKey="USD" fill="#0284c7" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Chart 6: Itemized Charges Breakdown */}
        <div className="glass-panel" style={styles.chartCard}>
          <div style={styles.chartHeader}>
            <span style={styles.chartTitle}>6. Itemized Freight Charges Breakdown</span>
            <DollarSign size={18} color="var(--color-secondary)" />
          </div>
          <div style={styles.chartBody}>
            <ResponsiveContainer width="100%" height={260}>
              <PieChart>
                <Pie data={chargesBreakdownData} dataKey="value" nameKey="name" outerRadius={80}>
                  {chargesBreakdownData.map((entry, index) => (
                    <Cell key={`charge-${index}`} fill={COLORS[index % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip contentStyle={customTooltipStyle} formatter={(val) => [`$${val.toLocaleString()}`, 'Cost']} />
                <Legend wrapperStyle={{ fontSize: '0.72rem' }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Chart 7: Cargo Weight Distribution */}
        <div className="glass-panel" style={styles.chartCard}>
          <div style={styles.chartHeader}>
            <span style={styles.chartTitle}>7. Cargo Gross Weight Histogram</span>
            <Scale size={18} color="var(--color-primary)" />
          </div>
          <div style={styles.chartBody}>
            <ResponsiveContainer width="100%" height={260}>
              <BarChart data={weightDistData} margin={{ top: 10, right: 10, left: 10, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="name" stroke="#64748b" fontSize={12} />
                <YAxis stroke="#64748b" fontSize={12} />
                <Tooltip contentStyle={customTooltipStyle} />
                <Bar dataKey="Shipments" fill="#8b5cf6" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Chart 8: Spend by Origin Country */}
        <div className="glass-panel" style={styles.chartCard}>
          <div style={styles.chartHeader}>
            <span style={styles.chartTitle}>8. Spend by Country of Origin</span>
            <Compass size={18} color="var(--color-primary)" />
          </div>
          <div style={styles.chartBody}>
            <ResponsiveContainer width="100%" height={260}>
              <BarChart data={originCountryData} margin={{ top: 10, right: 10, left: 10, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="name" stroke="#64748b" fontSize={12} />
                <YAxis stroke="#64748b" fontSize={12} tickFormatter={v => `$${(v/1000).toFixed(0)}k`} />
                <Tooltip contentStyle={customTooltipStyle} formatter={(val) => [`$${val.toLocaleString()}`, 'Spend']} />
                <Bar dataKey="USD" fill="#f59e0b" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Chart 9: Average Lead Time by Mode */}
        <div className="glass-panel" style={styles.chartCard}>
          <div style={styles.chartHeader}>
            <span style={styles.chartTitle}>9. Average Lead Time (Days)</span>
            <Clock size={18} color="var(--color-warning)" />
          </div>
          <div style={styles.chartBody}>
            <ResponsiveContainer width="100%" height={260}>
              <BarChart data={leadTimeByModeData} margin={{ top: 10, right: 10, left: 10, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="name" stroke="#64748b" fontSize={12} />
                <YAxis stroke="#64748b" fontSize={12} tickFormatter={v => `${v}d`} />
                <Tooltip contentStyle={customTooltipStyle} formatter={(val) => [`${val} Days`, 'Avg Lead Time']} />
                <Bar dataKey="avgDays" fill="#ec4899" radius={[4, 4, 0, 0]} name="Avg Days" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Chart 10: On-Time vs Delayed Monthly Trend */}
        <div className="glass-panel" style={styles.chartCard}>
          <div style={styles.chartHeader}>
            <span style={styles.chartTitle}>10. Monthly On-Time vs Delayed Count</span>
            <AlertTriangle size={18} color="var(--color-danger)" />
          </div>
          <div style={styles.chartBody}>
            <ResponsiveContainer width="100%" height={260}>
              <BarChart data={onTimeVsDelayedData} margin={{ top: 10, right: 10, left: 10, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="month" stroke="#64748b" fontSize={12} />
                <YAxis stroke="#64748b" fontSize={12} />
                <Tooltip contentStyle={customTooltipStyle} />
                <Bar dataKey="OnTime" stackId="a" fill="#10b981" name="On Time" />
                <Bar dataKey="Delayed" stackId="a" fill="#ef4444" name="Delayed" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Chart 11: Port of Destination Traffic */}
        <div className="glass-panel" style={styles.chartCard}>
          <div style={styles.chartHeader}>
            <span style={styles.chartTitle}>11. Port of Destination Traffic</span>
            <Anchor size={18} color="var(--color-primary)" />
          </div>
          <div style={styles.chartBody}>
            <ResponsiveContainer width="100%" height={260}>
              <PieChart>
                <Pie data={portTrafficData} dataKey="value" nameKey="name" innerRadius={40} outerRadius={80}>
                  {portTrafficData.map((entry, index) => (
                    <Cell key={`port-${index}`} fill={COLORS[index % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip contentStyle={customTooltipStyle} />
                <Legend wrapperStyle={{ fontSize: '0.78rem' }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Chart 12: Incoterms Distribution */}
        <div className="glass-panel" style={styles.chartCard}>
          <div style={styles.chartHeader}>
            <span style={styles.chartTitle}>12. Incoterms Distribution</span>
            <ShieldCheck size={18} color="var(--color-secondary)" />
          </div>
          <div style={styles.chartBody}>
            <ResponsiveContainer width="100%" height={260}>
              <BarChart data={incotermsData} margin={{ top: 10, right: 10, left: 10, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="name" stroke="#64748b" fontSize={12} />
                <YAxis stroke="#64748b" fontSize={12} />
                <Tooltip contentStyle={customTooltipStyle} />
                <Bar dataKey="Count" fill="#1e3a8a" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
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
    gap: '20px',
  },
  filterBar: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: '12px 18px',
    backgroundColor: '#ffffff',
    border: '1px solid var(--border-light)',
    borderRadius: '6px',
    flexWrap: 'wrap',
    gap: '12px',
  },
  filterTitleGroup: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
  },
  filterLabel: {
    fontSize: '0.88rem',
    fontWeight: '600',
    color: 'var(--text-primary)',
  },
  filterBtnGroup: {
    display: 'flex',
    gap: '8px',
    flexWrap: 'wrap',
  },
  kpiCard: {
    padding: '20px',
    display: 'flex',
    flexDirection: 'column',
  },
  kpiHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: '8px',
  },
  kpiTitle: {
    fontSize: '0.82rem',
    fontWeight: '600',
    color: 'var(--text-secondary)',
    textTransform: 'uppercase',
    letterSpacing: '0.03em',
  },
  kpiValue: {
    fontSize: '1.75rem',
    fontWeight: '800',
    color: 'var(--text-primary)',
  },
  kpiSubValue: {
    fontSize: '0.85rem',
    fontWeight: '600',
    color: 'var(--text-secondary)',
    marginTop: '2px',
  },
  kpiFooter: {
    fontSize: '0.72rem',
    color: 'var(--text-muted)',
    marginTop: '10px',
    borderTop: '1px solid var(--border-light)',
    paddingTop: '6px',
  },
  chartsGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))',
    gap: '20px',
  },
  chartCard: {
    padding: '20px',
    display: 'flex',
    flexDirection: 'column',
    gap: '14px',
    minHeight: '340px',
  },
  chartHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderBottom: '1px solid var(--border-light)',
    paddingBottom: '10px',
  },
  chartTitle: {
    fontSize: '0.92rem',
    fontWeight: '700',
    color: 'var(--color-primary)',
  },
  chartBody: {
    flexGrow: 1,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: '100%',
  }
};
