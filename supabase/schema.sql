-- Create shipments table
CREATE TABLE IF NOT EXISTS public.shipments (
    id BIGSERIAL PRIMARY KEY,
    supplier_name TEXT NOT NULL,
    po_number TEXT NOT NULL,
    item_description TEXT NOT NULL,
    mode TEXT NOT NULL CHECK (mode IN ('Air', 'Sea', 'Road', 'Land')),
    incoterms TEXT NOT NULL,
    request_date DATE NOT NULL,
    origin_country TEXT NOT NULL,
    destination_country TEXT NOT NULL,
    port_of_loading TEXT,
    port_of_destination TEXT,
    vessel_departed_date DATE,
    vessel_arrival_date DATE,
    shipment_received_factory_date DATE, -- This is the Actual Delivery Date
    expected_delivery_date DATE,
    gross_weight NUMERIC NOT NULL,
    quantity NUMERIC NOT NULL,
    sea_freight NUMERIC DEFAULT 0,
    air_freight NUMERIC DEFAULT 0,
    exw_charges NUMERIC DEFAULT 0,
    local_charges NUMERIC DEFAULT 0,
    cha_charges NUMERIC DEFAULT 0,
    transport_charges NUMERIC DEFAULT 0,
    freight_forwarding_charges NUMERIC DEFAULT 0,
    status TEXT NOT NULL DEFAULT 'Order Placed' CHECK (status IN ('Order Placed', 'Picked Up', 'Departed', 'In Transit', 'Arrived', 'Reached', 'Delivered')),
    created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Enable RLS
ALTER TABLE public.shipments ENABLE ROW LEVEL SECURITY;

-- Create policies (Anyone authenticated can read and write all shipments)
CREATE POLICY "Allow read access to all authenticated users"
    ON public.shipments
    FOR SELECT
    TO authenticated
    USING (true);

CREATE POLICY "Allow insert access to all authenticated users"
    ON public.shipments
    FOR INSERT
    TO authenticated
    WITH CHECK (true);

CREATE POLICY "Allow update access to all authenticated users"
    ON public.shipments
    FOR UPDATE
    TO authenticated
    USING (true)
    WITH CHECK (true);

CREATE POLICY "Allow delete access to all authenticated users"
    ON public.shipments
    FOR DELETE
    TO authenticated
    USING (true);

-- Create index for faster lookups
CREATE INDEX IF NOT EXISTS idx_shipments_po_number ON public.shipments(po_number);
CREATE INDEX IF NOT EXISTS idx_shipments_supplier_name ON public.shipments(supplier_name);
CREATE INDEX IF NOT EXISTS idx_shipments_status ON public.shipments(status);
