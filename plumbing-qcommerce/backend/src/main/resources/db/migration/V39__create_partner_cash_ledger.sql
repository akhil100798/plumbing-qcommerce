-- V39: Partner Cash-on-Delivery (COD) collection & remittance ledger
-- Also expands service_orders.status CHECK constraint (if present) to include COD_PENDING.

CREATE TABLE IF NOT EXISTS partner_cash_ledger (
    id BIGSERIAL PRIMARY KEY,
    partner_id BIGINT NOT NULL REFERENCES users(id),
    service_order_id BIGINT NOT NULL UNIQUE REFERENCES service_orders(id),
    amount_gross NUMERIC(19, 2) NOT NULL CHECK (amount_gross >= 0),
    commission_amount NUMERIC(19, 2) NOT NULL DEFAULT 0.00 CHECK (commission_amount >= 0),
    net_owed_to_platform NUMERIC(19, 2) NOT NULL DEFAULT 0.00 CHECK (net_owed_to_platform >= 0),
    status VARCHAR(32) NOT NULL DEFAULT 'COLLECTED_BY_PARTNER'
        CHECK (status IN ('COLLECTED_BY_PARTNER', 'REMITTED', 'ADJUSTED')),
    collected_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    remitted_at TIMESTAMP,
    notes TEXT,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_partner_cash_ledger_partner_status
    ON partner_cash_ledger (partner_id, status);
CREATE INDEX IF NOT EXISTS idx_partner_cash_ledger_status_collected
    ON partner_cash_ledger (status, collected_at DESC);

DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.table_constraints
        WHERE table_name = 'service_orders'
          AND constraint_name = 'service_orders_status_check'
    ) THEN
        ALTER TABLE service_orders DROP CONSTRAINT service_orders_status_check;
        ALTER TABLE service_orders
            ADD CONSTRAINT service_orders_status_check
            CHECK (status IN (
                'PENDING',
                'ACCEPTED',
                'IN_PROGRESS',
                'COMBINED_ORDER',
                'MATERIALS_REQUIRED',
                'WAITING_FOR_STORE',
                'READY_FOR_PRODUCT_PICKUP',
                'PLUMBER_COLLECTING_PRODUCTS',
                'PRODUCTS_COLLECTED',
                'RETURNING_TO_CUSTOMER',
                'WORK_RESUMED',
                'CUSTOMER_CONFIRMED',
                'COMPLETED',
                'COD_PENDING',
                'PAID',
                'CANCELLED'
            ));
    END IF;
END $$;
