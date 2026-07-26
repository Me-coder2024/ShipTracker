import { useState, useEffect } from 'react';
import { X, Save, Edit3, PlusCircle } from 'lucide-react';

export default function ShipmentForm({ shipment, onSave, onClose }) {
  const isEdit = !!shipment;
  
  // Basic Details
  const [supplierName, setSupplierName] = useState('');
  const [poNumber, setPoNumber] = useState('');
  const [itemDescription, setItemDescription] = useState('');
  const [mode, setMode] = useState('Air');
  const [incoterms, setIncoterms] = useState('EXW');
  const [requestDate, setRequestDate] = useState('');
  
  // Routing Details
  const [originCountry, setOriginCountry] = useState('');
  const [destinationCountry, setDestinationCountry] = useState('');
  const [portOfLoading, setPortOfLoading] = useState('');
  const [portOfDestination, setPortOfDestination] = useState('');
  
  // Milestones
  const [status, setStatus] = useState('Order Placed');
  const [expectedDeliveryDate, setExpectedDeliveryDate] = useState('');
  const [vesselDepartedDate, setVesselDepartedDate] = useState('');
  const [vesselArrivalDate, setVesselArrivalDate] = useState('');
  const [shipmentReceivedFactoryDate, setShipmentReceivedFactoryDate] = useState('');
  
  // Specs & Costs
  const [grossWeight, setGrossWeight] = useState(0);
  const [quantity, setQuantity] = useState(0);
  
  const [seaFreight, setSeaFreight] = useState(0);
  const [airFreight, setAirFreight] = useState(0);
  const [exwCharges, setExwCharges] = useState(0);
  const [localCharges, setLocalCharges] = useState(0);
  const [chaCharges, setChaCharges] = useState(0);
  const [transportCharges, setTransportCharges] = useState(0);
  const [freightForwardingCharges, setFreightForwardingCharges] = useState(0);

  // Load shipment if in Edit Mode
  useEffect(() => {
    if (shipment) {
      setSupplierName(shipment.supplier_name || '');
      setPoNumber(shipment.po_number || '');
      setItemDescription(shipment.item_description || '');
      setMode(shipment.mode || 'Air');
      setIncoterms(shipment.incoterms || 'EXW');
      setRequestDate(shipment.request_date || '');
      setOriginCountry(shipment.origin_country || '');
      setDestinationCountry(shipment.destination_country || '');
      setPortOfLoading(shipment.port_of_loading || '');
      setPortOfDestination(shipment.port_of_destination || '');
      setStatus(shipment.status || 'Order Placed');
      setExpectedDeliveryDate(shipment.expected_delivery_date || '');
      setVesselDepartedDate(shipment.vessel_departed_date || '');
      setVesselArrivalDate(shipment.vessel_arrival_date || '');
      setShipmentReceivedFactoryDate(shipment.shipment_received_factory_date || '');
      setGrossWeight(parseFloat(shipment.gross_weight) || 0);
      setQuantity(parseFloat(shipment.quantity) || 0);
      setSeaFreight(parseFloat(shipment.sea_freight) || 0);
      setAirFreight(parseFloat(shipment.air_freight) || 0);
      setExwCharges(parseFloat(shipment.exw_charges) || 0);
      setLocalCharges(parseFloat(shipment.local_charges) || 0);
      setChaCharges(parseFloat(shipment.cha_charges) || 0);
      setTransportCharges(parseFloat(shipment.transport_charges) || 0);
      setFreightForwardingCharges(parseFloat(shipment.freight_forwarding_charges) || 0);
    } else {
      // Default dates
      const today = new Date().toISOString().split('T')[0];
      setRequestDate(today);
    }
  }, [shipment]);

  // Auto-calculate Expected Delivery Date based on Lead Times
  // Only auto-fill if expectedDeliveryDate is empty or we change Mode/Request Date
  useEffect(() => {
    if (!requestDate) return;
    
    // If editing, don't overwrite user's saved expected date unless they manually trigger or it is blank
    if (isEdit && expectedDeliveryDate) return;

    const reqDateObj = new Date(requestDate);
    let leadDays = 5; // Default for Air

    if (mode === 'Sea') {
      leadDays = 30;
    } else if (mode === 'Road') {
      leadDays = 10;
    }

    reqDateObj.setDate(reqDateObj.getDate() + leadDays);
    const expectedStr = reqDateObj.toISOString().split('T')[0];
    setExpectedDeliveryDate(expectedStr);
  }, [mode, requestDate]);

  // Sum of all charges
  const totalCost = (
    parseFloat(seaFreight) +
    parseFloat(airFreight) +
    parseFloat(exwCharges) +
    parseFloat(localCharges) +
    parseFloat(chaCharges) +
    parseFloat(transportCharges) +
    parseFloat(freightForwardingCharges)
  );

  const handleSubmit = (e) => {
    e.preventDefault();

    const formData = {
      supplier_name: supplierName,
      po_number: poNumber,
      item_description: itemDescription,
      mode,
      incoterms,
      request_date: requestDate,
      origin_country: originCountry,
      destination_country: destinationCountry,
      port_of_loading: portOfLoading || null,
      port_of_destination: portOfDestination || null,
      status,
      expected_delivery_date: expectedDeliveryDate || null,
      vessel_departed_date: vesselDepartedDate || null,
      vessel_arrival_date: vesselArrivalDate || null,
      shipment_received_factory_date: shipmentReceivedFactoryDate || null,
      gross_weight: parseFloat(grossWeight),
      quantity: parseFloat(quantity),
      sea_freight: parseFloat(seaFreight),
      air_freight: parseFloat(airFreight),
      exw_charges: parseFloat(exwCharges),
      local_charges: parseFloat(localCharges),
      cha_charges: parseFloat(chaCharges),
      transport_charges: parseFloat(transportCharges),
      freight_forwarding_charges: parseFloat(freightForwardingCharges),
    };

    if (isEdit) {
      formData.id = shipment.id;
    }

    onSave(formData);
  };

  return (
    <div className="modal-overlay">
      <div className="modal-content animate-fade-in" style={styles.modalWidth}>
        <div className="modal-header">
          <div style={styles.headerTitleArea}>
            {isEdit ? (
              <Edit3 size={20} color="var(--color-secondary)" />
            ) : (
              <PlusCircle size={20} color="var(--color-primary)" />
            )}
            <h2>{isEdit ? `Edit Shipment PO #${poNumber}` : 'Log New Shipment'}</h2>
          </div>
          <button onClick={onClose} className="close-btn">
            <X size={20} />
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="modal-body" style={styles.modalBodyScroll}>
            {/* Grid Layout of Form */}
            <div style={styles.formGrid}>
              
              {/* SECTION 1: ORDER INFO */}
              <div style={styles.formSection}>
                <h3 style={styles.sectionHeading}>1. Order Details</h3>
                
                <div style={styles.fieldRow}>
                  <div>
                    <label htmlFor="poNumber">PO Number *</label>
                    <input
                      id="poNumber"
                      type="text"
                      required
                      placeholder="e.g. PO-8923A"
                      value={poNumber}
                      onChange={(e) => setPoNumber(e.target.value)}
                    />
                  </div>
                  <div>
                    <label htmlFor="supplierName">Supplier Name *</label>
                    <input
                      id="supplierName"
                      type="text"
                      required
                      placeholder="Supplier Ltd"
                      value={supplierName}
                      onChange={(e) => setSupplierName(e.target.value)}
                    />
                  </div>
                </div>

                <div style={{ marginTop: '12px' }}>
                  <label htmlFor="itemDescription">Item Description *</label>
                  <textarea
                    id="itemDescription"
                    required
                    rows={2}
                    placeholder="Enter item description and packing list info..."
                    value={itemDescription}
                    onChange={(e) => setItemDescription(e.target.value)}
                    style={styles.textarea}
                  />
                </div>

                <div style={{ ...styles.fieldRow, marginTop: '12px' }}>
                  <div>
                    <label htmlFor="mode">Shipping Mode *</label>
                    <select id="mode" value={mode} onChange={(e) => setMode(e.target.value)}>
                      <option value="Air">Air</option>
                      <option value="Sea">Sea</option>
                      <option value="Road">Road</option>
                    </select>
                  </div>
                  <div>
                    <label htmlFor="incoterms">Incoterms *</label>
                    <select id="incoterms" value={incoterms} onChange={(e) => setIncoterms(e.target.value)}>
                      <option value="EXW">EXW (Ex Works)</option>
                      <option value="FOB">FOB (Free on Board)</option>
                      <option value="CIF">CIF (Cost, Insurance & Freight)</option>
                      <option value="DAP">DAP (Delivered at Place)</option>
                      <option value="DDP">DDP (Delivered Duty Paid)</option>
                      <option value="FCA">FCA (Free Carrier)</option>
                    </select>
                  </div>
                </div>

                <div style={{ ...styles.fieldRow, marginTop: '12px' }}>
                  <div>
                    <label htmlFor="grossWeight">Gross Weight (kg) *</label>
                    <input
                      id="grossWeight"
                      type="number"
                      required
                      min="0"
                      step="0.01"
                      value={grossWeight}
                      onChange={(e) => setGrossWeight(e.target.value)}
                    />
                  </div>
                  <div>
                    <label htmlFor="quantity">Quantity *</label>
                    <input
                      id="quantity"
                      type="number"
                      required
                      min="0"
                      value={quantity}
                      onChange={(e) => setQuantity(e.target.value)}
                    />
                  </div>
                </div>
              </div>

              {/* SECTION 2: ROUTES & STATUS */}
              <div style={styles.formSection}>
                <h3 style={styles.sectionHeading}>2. Routing & Milestones</h3>

                <div style={styles.fieldRow}>
                  <div>
                    <label htmlFor="originCountry">Origin Country *</label>
                    <input
                      id="originCountry"
                      type="text"
                      required
                      placeholder="e.g. Germany"
                      value={originCountry}
                      onChange={(e) => setOriginCountry(e.target.value)}
                    />
                  </div>
                  <div>
                    <label htmlFor="destinationCountry">Destination Country *</label>
                    <input
                      id="destinationCountry"
                      type="text"
                      required
                      placeholder="e.g. India"
                      value={destinationCountry}
                      onChange={(e) => setDestinationCountry(e.target.value)}
                    />
                  </div>
                </div>

                <div style={{ ...styles.fieldRow, marginTop: '12px' }}>
                  <div>
                    <label htmlFor="portOfLoading">Port of Loading</label>
                    <input
                      id="portOfLoading"
                      type="text"
                      placeholder="Hamburg Port"
                      value={portOfLoading}
                      onChange={(e) => setPortOfLoading(e.target.value)}
                    />
                  </div>
                  <div>
                    <label htmlFor="portOfDestination">Port of Destination</label>
                    <input
                      id="portOfDestination"
                      type="text"
                      placeholder="Nhava Sheva Port"
                      value={portOfDestination}
                      onChange={(e) => setPortOfDestination(e.target.value)}
                    />
                  </div>
                </div>

                <div style={{ ...styles.fieldRow, marginTop: '12px' }}>
                  <div>
                    <label htmlFor="status">Current Status *</label>
                    <select id="status" value={status} onChange={(e) => setStatus(e.target.value)}>
                      <option value="Order Placed">Order Placed</option>
                      <option value="Picked Up">Picked Up</option>
                      <option value="Departed">Departed (Ports)</option>
                      <option value="In Transit">In Transit</option>
                      <option value="Arrived">Arrived (Destination Port)</option>
                      <option value="Reached">Reached (Customs Clearance)</option>
                      <option value="Delivered">Delivered (Factory Receipt)</option>
                    </select>
                  </div>
                  <div>
                    <label htmlFor="requestDate">Request Date *</label>
                    <input
                      id="requestDate"
                      type="date"
                      required
                      value={requestDate}
                      onChange={(e) => setRequestDate(e.target.value)}
                    />
                  </div>
                </div>

                <div style={{ ...styles.fieldRow, marginTop: '12px' }}>
                  <div>
                    <label htmlFor="expectedDeliveryDate">Expected Delivery Date *</label>
                    <input
                      id="expectedDeliveryDate"
                      type="date"
                      required
                      value={expectedDeliveryDate}
                      onChange={(e) => setExpectedDeliveryDate(e.target.value)}
                    />
                  </div>
                  <div>
                    <label htmlFor="vesselDepartedDate">Vessel Departed Date</label>
                    <input
                      id="vesselDepartedDate"
                      type="date"
                      value={vesselDepartedDate}
                      onChange={(e) => setVesselDepartedDate(e.target.value)}
                    />
                  </div>
                </div>

                <div style={{ ...styles.fieldRow, marginTop: '12px' }}>
                  <div>
                    <label htmlFor="vesselArrivalDate">Vessel Arrival Date</label>
                    <input
                      id="vesselArrivalDate"
                      type="date"
                      value={vesselArrivalDate}
                      onChange={(e) => setVesselArrivalDate(e.target.value)}
                    />
                  </div>
                  <div>
                    <label htmlFor="shipmentReceivedFactoryDate">Actual Delivery Date</label>
                    <input
                      id="shipmentReceivedFactoryDate"
                      type="date"
                      value={shipmentReceivedFactoryDate}
                      onChange={(e) => setShipmentReceivedFactoryDate(e.target.value)}
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* SECTION 3: FINANCIAL CHARGES */}
            <div style={{ ...styles.formSection, marginTop: '24px' }}>
              <h3 style={styles.sectionHeading}>3. Spend Breakdown (USD)</h3>
              
              <div style={styles.financialGrid}>
                <div>
                  <label htmlFor="seaFreight">Sea Freight ($)</label>
                  <input
                    id="seaFreight"
                    type="number"
                    min="0"
                    step="0.01"
                    value={seaFreight}
                    onChange={(e) => setSeaFreight(e.target.value)}
                  />
                </div>
                
                <div>
                  <label htmlFor="airFreight">Air Freight ($)</label>
                  <input
                    id="airFreight"
                    type="number"
                    min="0"
                    step="0.01"
                    value={airFreight}
                    onChange={(e) => setAirFreight(e.target.value)}
                  />
                </div>

                <div>
                  <label htmlFor="exwCharges">EXW Charges ($)</label>
                  <input
                    id="exwCharges"
                    type="number"
                    min="0"
                    step="0.01"
                    value={exwCharges}
                    onChange={(e) => setExwCharges(e.target.value)}
                  />
                </div>

                <div>
                  <label htmlFor="localCharges">Local Charges ($)</label>
                  <input
                    id="localCharges"
                    type="number"
                    min="0"
                    step="0.01"
                    value={localCharges}
                    onChange={(e) => setLocalCharges(e.target.value)}
                  />
                </div>

                <div>
                  <label htmlFor="chaCharges">CHA Charges ($)</label>
                  <input
                    id="chaCharges"
                    type="number"
                    min="0"
                    step="0.01"
                    value={chaCharges}
                    onChange={(e) => setChaCharges(e.target.value)}
                  />
                </div>

                <div>
                  <label htmlFor="transportCharges">Transport Charges ($)</label>
                  <input
                    id="transportCharges"
                    type="number"
                    min="0"
                    step="0.01"
                    value={transportCharges}
                    onChange={(e) => setTransportCharges(e.target.value)}
                  />
                </div>

                <div>
                  <label htmlFor="freightForwardingCharges">Freight Forwarding ($)</label>
                  <input
                    id="freightForwardingCharges"
                    type="number"
                    min="0"
                    step="0.01"
                    value={freightForwardingCharges}
                    onChange={(e) => setFreightForwardingCharges(e.target.value)}
                  />
                </div>
              </div>

              {/* Dynamic Live Cost Summary */}
              <div style={styles.formCostSummary}>
                <span>Dynamically Calculated Total Spend:</span>
                <strong style={styles.formCostText}>${totalCost.toLocaleString('en-US', { minimumFractionDigits: 2 })}</strong>
              </div>
            </div>

          </div>

          <div className="modal-footer">
            <button type="button" onClick={onClose} className="btn btn-secondary">
              Cancel
            </button>
            <button type="submit" className="btn btn-primary">
              <Save size={18} /> {isEdit ? 'Save Changes' : 'Log Shipment'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

const styles = {
  modalWidth: {
    maxWidth: '900px',
  },
  modalBodyScroll: {
    maxHeight: '72vh',
    overflowY: 'auto',
  },
  headerTitleArea: {
    display: 'flex',
    alignItems: 'center',
    gap: '12px',
  },
  formGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
    gap: '24px',
  },
  formSection: {
    background: '#f8fafc',
    border: '1px solid var(--border-light)',
    borderRadius: '4px',
    padding: '20px',
  },
  sectionHeading: {
    fontSize: '0.98rem',
    fontWeight: '700',
    color: 'var(--color-primary)',
    marginBottom: '16px',
    borderBottom: '1px solid var(--border-light)',
    paddingBottom: '6px',
  },
  fieldRow: {
    display: 'grid',
    gridTemplateColumns: '1fr 1fr',
    gap: '12px',
  },
  textarea: {
    resize: 'vertical',
  },
  financialGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(110px, 1fr))',
    gap: '12px',
  },
  formCostSummary: {
    marginTop: '20px',
    padding: '16px',
    backgroundColor: '#f1f5f9',
    border: '1px dashed #cbd5e1',
    borderRadius: '4px',
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    fontSize: '0.92rem',
  },
  formCostText: {
    fontSize: '1.25rem',
    color: 'var(--color-primary)',
    fontWeight: '800',
  }
};
