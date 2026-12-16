# ShipTracker

Shipment dashboard with Excel import and export.

The import screen converts spreadsheet dates and numeric values before shipment details appear in the dashboard. A shipment can carry dates for pickup, departure, arrival and factory receipt.

## Repository guide

- [ImportExport.jsx](./src/components/ImportExport.jsx)
- [ShipmentDetail.jsx](./src/components/ShipmentDetail.jsx)
- [ShipmentForm.jsx](./src/components/ShipmentForm.jsx)

Test with synthetic rows containing Excel serial dates, empty cells and zero freight charges. Confirm permission before sharing supplier records.
