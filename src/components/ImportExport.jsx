import { useState, useRef } from 'react';
import * as XLSX from 'xlsx';
import Papa from 'papaparse';
import { 
  Upload, Download, FileText, CheckCircle, 
  AlertTriangle, ArrowRight, Loader2, X
} from 'lucide-react';
import { supabase } from '../utils/supabaseClient';

export default function ImportExport({ onImportSuccess, shipments }) {
  const [importing, setImporting] = useState(false);
  const [errorMsg, setErrorMsg] = useState(null);
  const [successMsg, setSuccessMsg] = useState(null);
  const [previewData, setPreviewData] = useState([]);
  const [showPreviewModal, setShowPreviewModal] = useState(false);
  const fileInputRef = useRef(null);

  // Template Columns Definition
  const templateHeaders = [
    'PO Number', 'Supplier Name', 'Item Description', 'Mode', 'Incoterms', 
    'Request Date', 'Origin Country', 'Destination Country', 'Port of Loading', 
    'Port of Destination', 'Gross Weight', 'Quantity', 'Sea Freight', 
    'Air Freight', 'EXW Charges', 'Local Charges', 'CHA Charges', 
    'Transport Charges', 'Freight Forwarding Charges', 'Status', 
    'Expected Delivery Date', 'Vessel Departed Date', 'Vessel Arrival Date', 
    'Actual Delivery Date'
  ];

  // Helper: Format Date for SQL (YYYY-MM-DD)
  const parseExcelDate = (val) => {
    if (!val) return null;
    
    // Check if it is a serial number date from Excel
    if (typeof val === 'number') {
      const date = new Date((val - 25569) * 86400 * 1000);
      return date.toISOString().split('T')[0];
    }
    
    try {
      const d = new Date(val);
      if (!isNaN(d.getTime())) {
        return d.toISOString().split('T')[0];
      }
    } catch (e) {
      console.warn("Date parse error", e);
    }
    return null;
  };

  // Convert files to JSON
  const handleFileChange = (e) => {
    const file = e.target.files[0];
    if (!file) return;

    setErrorMsg(null);
    setSuccessMsg(null);
    setImporting(true);

    const fileExtension = file.name.split('.').pop().toLowerCase();

    const parseResults = (rawRows) => {
      if (rawRows.length === 0) {
        setErrorMsg('The uploaded file is empty.');
        setImporting(false);
        return;
      }

      // Dynamic header mapping
      const mapped = rawRows.map(row => {
        // Map flexible key matches
        const getValue = (keys) => {
          for (let k of keys) {
            // Find key in case-insensitive way
            const foundKey = Object.keys(row).find(rk => rk.toLowerCase().replace(/\s/g, '') === k.toLowerCase().replace(/\s/g, ''));
            if (foundKey !== undefined) return row[foundKey];
          }
          return null;
        };

        // Standard lead time calculations fallback if expected delivery date is missing
        const reqDate = parseExcelDate(getValue(['requestdate', 'reqdate', 'orderdate']));
        const shipMode = getValue(['mode', 'shippingmode']) || 'Air';
        
        let leadDays = 5;
        if (shipMode === 'Sea') leadDays = 30;
        if (shipMode === 'Road') leadDays = 10;

        let expectedDate = parseExcelDate(getValue(['expecteddeliverydate', 'expecteddate', 'planneddeliverydate']));
        if (!expectedDate && reqDate) {
          const reqD = new Date(reqDate);
          reqD.setDate(reqD.getDate() + leadDays);
          expectedDate = reqD.toISOString().split('T')[0];
        }

        return {
          po_number: String(getValue(['ponumber', 'po#', 'po']) || 'PO-TEMP'),
          supplier_name: String(getValue(['suppliername', 'supplier']) || 'Unknown Supplier'),
          item_description: String(getValue(['itemdescription', 'description', 'items']) || 'No Description'),
          mode: ['Air', 'Sea', 'Road'].includes(shipMode) ? shipMode : 'Air',
          incoterms: String(getValue(['incoterms', 'incoterm']) || 'EXW'),
          request_date: reqDate || new Date().toISOString().split('T')[0],
          origin_country: String(getValue(['origincountry', 'origin', 'country']) || 'Germany'),
          destination_country: String(getValue(['destinationcountry', 'destination', 'destcountry']) || 'India'),
          port_of_loading: getValue(['portofloading', 'loadingport', 'pol']),
          port_of_destination: getValue(['portofdestination', 'destinationport', 'pod']),
          gross_weight: parseFloat(getValue(['grossweight', 'weight', 'weightkg']) || 0),
          quantity: parseFloat(getValue(['quantity', 'qty']) || 0),
          sea_freight: parseFloat(getValue(['seafreight', 'sea']) || 0),
          air_freight: parseFloat(getValue(['airfreight', 'air']) || 0),
          exw_charges: parseFloat(getValue(['exwcharges', 'exw']) || 0),
          local_charges: parseFloat(getValue(['localcharges', 'local']) || 0),
          cha_charges: parseFloat(getValue(['chacharges', 'cha']) || 0),
          transport_charges: parseFloat(getValue(['transportcharges', 'transport']) || 0),
          freight_forwarding_charges: parseFloat(getValue(['freightforwardingcharges', 'freightforwarding', 'forwarding']) || 0),
          status: String(getValue(['status', 'shipmentstatus']) || 'Order Placed'),
          expected_delivery_date: expectedDate,
          vessel_departed_date: parseExcelDate(getValue(['vesseldeparteddate', 'departeddate'])),
          vessel_arrival_date: parseExcelDate(getValue(['vesselarrivaldate', 'arrivaldate'])),
          shipment_received_factory_date: parseExcelDate(getValue(['actualdeliverydate', 'deliverydate', 'shipmentreceivedatfactorydate'])),
        };
      });

      setPreviewData(mapped);
      setShowPreviewModal(true);
      setImporting(false);
    };

    if (fileExtension === 'csv') {
      Papa.parse(file, {
        header: true,
        dynamicTyping: true,
        skipEmptyLines: true,
        complete: (results) => {
          parseResults(results.data);
        },
        error: (err) => {
          setErrorMsg(`CSV Parse Error: ${err.message}`);
          setImporting(false);
        }
      });
    } else if (['xlsx', 'xls'].includes(fileExtension)) {
      const reader = new FileReader();
      reader.onload = (e) => {
        try {
          const data = e.target.result;
          const workbook = XLSX.read(data, { type: 'binary' });
          const sheetName = workbook.SheetNames[0];
          const rawRows = XLSX.utils.sheet_to_json(workbook.Sheets[sheetName]);
          parseResults(rawRows);
        } catch (err) {
          setErrorMsg(`Excel Parse Error: ${err.message}`);
          setImporting(false);
        }
      };
      reader.onerror = () => {
        setErrorMsg('File reading failed.');
        setImporting(false);
      };
      reader.readAsBinaryString(file);
    } else {
      setErrorMsg('Unsupported file format. Please upload an Excel (.xlsx) or CSV file.');
      setImporting(false);
    }
  };

  // Submit bulk data to Supabase
  const handleBulkUpload = async () => {
    setImporting(true);
    setShowPreviewModal(false);
    setErrorMsg(null);
    setSuccessMsg(null);

    try {
      // Get current authenticated user
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('You must be signed in to import data.');

      // Inject created_by ID
      const finalUploadRows = previewData.map(row => ({
        ...row,
        created_by: user.id
      }));

      const { data, error } = await supabase
        .from('shipments')
        .insert(finalUploadRows)
        .select();

      if (error) throw error;

      setSuccessMsg(`Successfully imported ${data.length} shipments!`);
      if (onImportSuccess) {
        onImportSuccess();
      }
    } catch (err) {
      setErrorMsg(err.message || 'Error occurred while saving shipments to the database.');
    } finally {
      setImporting(false);
      setPreviewData([]);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  // Download template CSV file
  const handleDownloadTemplate = () => {
    const csvContent = Papa.unparse({
      fields: templateHeaders,
      data: [
        [
          'PO-2026A', 'Global Logistics AG', 'Premium Copper Tubing', 'Sea', 'FOB',
          '2026-07-01', 'Germany', 'India', 'Hamburg Port', 'Nhava Sheva Port',
          '2500', '10', '1500', '0', '400', '150', '200', '350', '250',
          'In Transit', '2026-07-31', '2026-07-05', '', ''
        ]
      ]
    });

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    const url = URL.createObjectURL(blob);
    link.setAttribute('href', url);
    link.setAttribute('download', 'shiptrack_import_template.csv');
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Export current list to Excel
  const handleExportExcel = () => {
    if (shipments.length === 0) {
      alert('No shipment data to export.');
      return;
    }

    const exportRows = shipments.map(s => {
      const getSumCost = () => {
        return (parseFloat(s.sea_freight) || 0) +
               (parseFloat(s.air_freight) || 0) +
               (parseFloat(s.exw_charges) || 0) +
               (parseFloat(s.local_charges) || 0) +
               (parseFloat(s.cha_charges) || 0) +
               (parseFloat(s.transport_charges) || 0) +
               (parseFloat(s.freight_forwarding_charges) || 0);
      };

      return {
        'Sr No': s.id,
        'PO Number': s.po_number,
        'Supplier Name': s.supplier_name,
        'Item Description': s.item_description,
        'Mode': s.mode,
        'Incoterms': s.incoterms,
        'Request Date': s.request_date,
        'Origin Country': s.origin_country,
        'Destination Country': s.destination_country,
        'Port of Loading': s.port_of_loading || '',
        'Port of Destination': s.port_of_destination || '',
        'Gross Weight (kg)': s.gross_weight,
        'Quantity': s.quantity,
        'Sea Freight ($)': s.sea_freight,
        'Air Freight ($)': s.air_freight,
        'EXW Charges ($)': s.exw_charges,
        'Local Charges ($)': s.local_charges,
        'CHA Charges ($)': s.cha_charges,
        'Transport Charges ($)': s.transport_charges,
        'Freight Forwarding ($)': s.freight_forwarding_charges,
        'Total Cost ($)': getSumCost(),
        'Status': s.status,
        'Expected Delivery Date': s.expected_delivery_date || '',
        'Vessel Departed Date': s.vessel_departed_date || '',
        'Vessel Arrival Date': s.vessel_arrival_date || '',
        'Actual Delivery Date': s.shipment_received_factory_date || ''
      };
    });

    const worksheet = XLSX.utils.json_to_sheet(exportRows);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Shipments');
    
    // Save buffer
    XLSX.writeFile(workbook, `shiptrack_export_${new Date().toISOString().split('T')[0]}.xlsx`);
  };

  return (
    <div className="glass-panel" style={styles.container}>
      <h3 style={styles.panelTitle}>Bulk Data Management</h3>
      <p style={styles.panelDesc}>
        Import new shipments in bulk from Excel or CSV files, or export the active shipment log.
      </p>

      {errorMsg && (
        <div style={styles.alertError}>
          <AlertTriangle size={18} />
          <span>{errorMsg}</span>
        </div>
      )}

      {successMsg && (
        <div style={styles.alertSuccess}>
          <CheckCircle size={18} />
          <span>{successMsg}</span>
        </div>
      )}

      <div style={styles.buttonsContainer}>
        {/* Upload Button */}
        <label className="btn btn-primary" style={styles.btnLabel}>
          {importing ? (
            <>
              <Loader2 size={18} className="spinner-icon" style={styles.spinner} /> Processing...
            </>
          ) : (
            <>
              <Upload size={18} /> Import Excel / CSV
            </>
          )}
          <input
            type="file"
            ref={fileInputRef}
            onChange={handleFileChange}
            accept=".xlsx, .xls, .csv"
            style={{ display: 'none' }}
            disabled={importing}
          />
        </label>

        {/* Export Button */}
        <button onClick={handleExportExcel} className="btn btn-secondary">
          <Download size={18} /> Export to Excel
        </button>

        {/* Download template */}
        <button onClick={handleDownloadTemplate} className="btn btn-secondary">
          <FileText size={18} /> Download Import Template
        </button>
      </div>

      {/* Preview Modal for Mapped Data */}
      {showPreviewModal && (
        <div className="modal-overlay">
          <div className="modal-content animate-fade-in" style={styles.modalWidth}>
            <div className="modal-header">
              <h2>Confirm Bulk Import Preview</h2>
              <button onClick={() => setShowPreviewModal(false)} className="close-btn">
                <X size={20} />
              </button>
            </div>

            <div className="modal-body" style={styles.previewModalBody}>
              <div style={styles.previewAlert}>
                <AlertTriangle size={18} color="var(--color-primary)" />
                <span>
                  Please verify the mapped columns from your file. We found{' '}
                  <strong>{previewData.length} records</strong>. Click **Confirm Import** to save.
                </span>
              </div>

              <div style={styles.previewTableWrapper}>
                <table style={styles.previewTable}>
                  <thead>
                    <tr>
                      <th>PO Number</th>
                      <th>Supplier Name</th>
                      <th>Mode</th>
                      <th>Route</th>
                      <th>Weight (kg)</th>
                      <th>Total Spend ($)</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {previewData.slice(0, 10).map((row, idx) => {
                      const spendSum = 
                        row.sea_freight + row.air_freight + row.exw_charges + 
                        row.local_charges + row.cha_charges + row.transport_charges + 
                        row.freight_forwarding_charges;
                      
                      return (
                        <tr key={idx} style={styles.previewTr}>
                          <td style={styles.previewTd}>{row.po_number}</td>
                          <td style={styles.previewTd}>{row.supplier_name}</td>
                          <td style={styles.previewTd}>{row.mode}</td>
                          <td style={styles.previewTd}>
                            {row.origin_country} ➔ {row.destination_country}
                          </td>
                          <td style={styles.previewTd}>{row.gross_weight.toLocaleString()}</td>
                          <td style={styles.previewTd}>${spendSum.toLocaleString()}</td>
                          <td style={styles.previewTd}>{row.status}</td>
                        </tr>
                      );
                    })}
                    {previewData.length > 10 && (
                      <tr>
                        <td colSpan={7} style={styles.moreRowsTd}>
                          And {previewData.length - 10} more rows...
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="modal-footer">
              <button 
                type="button" 
                onClick={() => setShowPreviewModal(false)} 
                className="btn btn-secondary"
              >
                Cancel
              </button>
              <button 
                type="button" 
                onClick={handleBulkUpload} 
                className="btn btn-primary"
              >
                Confirm Import ({previewData.length} rows)
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

const styles = {
  container: {
    padding: '24px',
    display: 'flex',
    flexDirection: 'column',
    gap: '12px',
  },
  panelTitle: {
    fontSize: '1.1rem',
    fontWeight: '700',
    color: 'var(--text-primary)',
  },
  panelDesc: {
    fontSize: '0.85rem',
    color: 'var(--text-secondary)',
    marginBottom: '8px',
  },
  buttonsContainer: {
    display: 'flex',
    gap: '12px',
    flexWrap: 'wrap',
    marginTop: '8px',
  },
  btnLabel: {
    margin: 0,
    cursor: 'pointer',
  },
  alertError: {
    display: 'flex',
    alignItems: 'center',
    gap: '10px',
    padding: '12px 16px',
    backgroundColor: '#fee2e2',
    border: '1px solid #fca5a5',
    borderRadius: '4px',
    color: '#991b1b',
    fontSize: '0.85rem',
    margin: '8px 0',
  },
  alertSuccess: {
    display: 'flex',
    alignItems: 'center',
    gap: '10px',
    padding: '12px 16px',
    backgroundColor: '#d1fae5',
    border: '1px solid #a7f3d0',
    borderRadius: '4px',
    color: '#065f46',
    fontSize: '0.85rem',
    margin: '8px 0',
  },
  modalWidth: {
    maxWidth: '800px',
  },
  previewModalBody: {
    maxHeight: '60vh',
    overflowY: 'auto',
  },
  previewAlert: {
    display: 'flex',
    alignItems: 'center',
    gap: '10px',
    padding: '12px 16px',
    backgroundColor: '#e0f2fe',
    border: '1px solid #bae6fd',
    borderRadius: '4px',
    color: '#0369a1',
    fontSize: '0.88rem',
    marginBottom: '16px',
  },
  previewTableWrapper: {
    borderRadius: '4px',
    border: '1px solid var(--border-light)',
    overflow: 'hidden',
  },
  previewTable: {
    width: '100%',
    borderCollapse: 'collapse',
    fontSize: '0.82rem',
    textAlign: 'left',
  },
  previewTr: {
    borderBottom: '1px solid var(--border-light)',
  },
  previewTd: {
    padding: '10px 14px',
  },
  moreRowsTd: {
    padding: '12px',
    textAlign: 'center',
    color: 'var(--text-muted)',
    fontStyle: 'italic',
    backgroundColor: '#f8fafc',
  },
  spinner: {
    animation: 'spin 1s linear infinite',
  }
};
