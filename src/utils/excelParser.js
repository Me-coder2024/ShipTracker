/**
 * Utility to parse, normalize, and map bulk Excel/CSV records from CHA FILE.xlsx or standard templates
 */

// Helper to convert Excel serial dates (e.g. 45744) or date strings to 'YYYY-MM-DD'
export function parseExcelDate(val) {
  if (!val) return null;
  
  // If it's already a valid YYYY-MM-DD string
  if (typeof val === 'string') {
    const trimmed = val.trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return trimmed;
    const parsed = new Date(trimmed);
    if (!isNaN(parsed.getTime())) {
      return parsed.toISOString().split('T')[0];
    }
  }

  // If it's an Excel serial date number
  if (typeof val === 'number' && val > 30000 && val < 60000) {
    const jsDate = new Date(Math.round((val - 25569) * 86400 * 1000));
    if (!isNaN(jsDate.getTime())) {
      return jsDate.toISOString().split('T')[0];
    }
  }

  return null;
}

// Helper to parse numbers safely
export function parseNum(val) {
  if (val === undefined || val === null || val === '') return 0;
  if (typeof val === 'number') return isNaN(val) ? 0 : val;
  const num = parseFloat(String(val).replace(/[^0-9.-]+/g, ''));
  return isNaN(num) ? 0 : num;
}

// Helper to normalize transit mode
export function normalizeMode(val) {
  if (!val) return 'Sea';
  const str = String(val).trim().toUpperCase();
  if (str.includes('AIR')) return 'Air';
  if (str.includes('ROAD') || str.includes('LAND') || str.includes('TRUCK')) return 'Road';
  return 'Sea';
}

// Helper to calculate status based on filled dates if status is missing
export function inferStatus(row, factoryArrival, vesselArrival, vesselDeparted, pickupDate) {
  if (row.status && typeof row.status === 'string' && row.status.trim()) {
    const s = row.status.trim();
    const validStatuses = ['Order Placed', 'Picked Up', 'Departed', 'In Transit', 'Arrived', 'Reached', 'Delivered'];
    const matched = validStatuses.find(v => v.toLowerCase() === s.toLowerCase());
    if (matched) return matched;
  }

  if (factoryArrival) return 'Delivered';
  if (vesselArrival) return 'Arrived';
  if (vesselDeparted) return 'In Transit';
  if (pickupDate) return 'Picked Up';
  return 'Order Placed';
}

// Main parser function for CHA FILE.xlsx and general Excel imports
export function parseLogisticsSheet(rawRows) {
  if (!Array.isArray(rawRows)) return [];

  const parsedRecords = [];

  rawRows.forEach((r, idx) => {
    // Find matching keys flexibly (case insensitive, underscore/space insensitive)
    const getKey = (...possibleNames) => {
      for (const p of possibleNames) {
        const target = p.toLowerCase().replace(/[^a-z0-9]/g, '');
        for (const key of Object.keys(r)) {
          const normKey = key.toLowerCase().replace(/[^a-z0-9]/g, '');
          if (normKey === target) return r[key];
        }
      }
      return undefined;
    };

    const supplier_name = String(getKey('supplier_name', 'supplier', 'vendor') || '').trim();
    const po_number = String(getKey('po_number', 'ponumber', 'po_no', 'po') || '').trim();
    const item_description = String(getKey('item_description', 'item', 'description', 'goods') || '').trim();
    
    // Skip empty filler rows
    if (!supplier_name && !po_number && !item_description) return;

    const mode = normalizeMode(getKey('mode', 'transport_mode', 'shipping_mode'));
    const incoterms = String(getKey('incoterms', 'incoterm', 'terms') || 'EXWORK').trim();
    
    const origin_country = String(getKey('country', 'origin_country', 'origin', 'from') || 'CHINA').trim().toUpperCase();
    const destination_country = String(getKey('destination_country', 'destination', 'to') || 'INDIA').trim().toUpperCase();

    const port_of_loading = String(getKey('port_of_loading', 'pol', 'loading_port') || origin_country).trim();
    const port_of_destination = String(getKey('port_of_destination', 'pod', 'discharge_port', 'destination_port') || 'NHAVASHEVA').trim();

    // Dates
    const request_date = parseExcelDate(getKey('request_date', 'po_date', 'date')) || new Date().toISOString().split('T')[0];
    const pickup_date = parseExcelDate(getKey('pickup_date', 'nomination_date'));
    const vessel_departed_date = parseExcelDate(getKey('vessel_departed_date', 'etd', 'atd', 'departure_date'));
    const vessel_arrival_date = parseExcelDate(getKey('vessel_arrival_date', 'eta', 'ata', 'arrival_date'));
    const shipment_received_factory_date = parseExcelDate(getKey('received_at_factory_date', 'shipment_received_factory_date', 'factory_arrival_date', 'delivery_date'));

    // Expected Delivery Date calculation
    let expected_delivery_date = parseExcelDate(getKey('expected_delivery_date', 'expected_date', 'target_date'));
    if (!expected_delivery_date && request_date) {
      const leadDays = mode === 'Air' ? 5 : mode === 'Road' ? 10 : 30;
      const reqD = new Date(request_date);
      reqD.setDate(reqD.getDate() + leadDays);
      expected_delivery_date = reqD.toISOString().split('T')[0];
    }

    // Quantitative metrics
    const gross_weight = parseNum(getKey('gross_weight_kg', 'gross_weight', 'weight', 'weight_kg'));
    const quantity = parseNum(getKey('quantity', 'qty', 'quality', 'units')) || 1;

    // Costs
    const sea_freight = parseNum(getKey('sea_freight', 'ocean_freight'));
    const air_freight = parseNum(getKey('air_freight'));
    const exw_charges = parseNum(getKey('exw_charges', 'exw'));
    const local_charges = parseNum(getKey('local_charges', 'local'));
    const cha_charges = parseNum(getKey('cha_charges', 'cha'));
    const transport_charges = parseNum(getKey('transport_charges', 'trucking'));
    const freight_forwarding_charges = parseNum(getKey('freight_charges', 'freight_forwarding_charges', 'forwarding_charges'));

    // Status
    const status = inferStatus(r, shipment_received_factory_date, vessel_arrival_date, vessel_departed_date, pickup_date);

    parsedRecords.push({
      po_number: po_number || `PO-IMP-${idx + 100}`,
      supplier_name: supplier_name || 'Unassigned Supplier',
      item_description: item_description || 'General Cargo',
      mode,
      incoterms,
      request_date,
      origin_country,
      destination_country,
      port_of_loading,
      port_of_destination,
      vessel_departed_date,
      vessel_arrival_date,
      shipment_received_factory_date,
      expected_delivery_date,
      gross_weight,
      quantity,
      sea_freight,
      air_freight,
      exw_charges,
      local_charges,
      cha_charges,
      transport_charges,
      freight_forwarding_charges,
      status
    });
  });

  return parsedRecords;
}
