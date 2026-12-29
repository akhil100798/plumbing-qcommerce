-- V40: Idempotent seed of 6 core plumbing hardware products for FixKart catalog.
-- Uses WHERE NOT EXISTS so re-runs and existing environments never duplicate rows.

INSERT INTO categories (name, description, parent_id)
SELECT 'Pipes', 'CPVC, UPVC, and PVC plumbing pipes', NULL
WHERE NOT EXISTS (SELECT 1 FROM categories WHERE name = 'Pipes');

INSERT INTO categories (name, description, parent_id)
SELECT 'Fittings', 'Elbows, tees, couplings, and pipe fittings', NULL
WHERE NOT EXISTS (SELECT 1 FROM categories WHERE name = 'Fittings');

INSERT INTO categories (name, description, parent_id)
SELECT 'Valves', 'Brass ball valves, angle valves, and shut-off valves', NULL
WHERE NOT EXISTS (SELECT 1 FROM categories WHERE name = 'Valves');

INSERT INTO categories (name, description, parent_id)
SELECT 'Sealants & Adhesives', 'Thread seal tapes and solvent cements', NULL
WHERE NOT EXISTS (SELECT 1 FROM categories WHERE name = 'Sealants & Adhesives');

INSERT INTO products (sku, name, description, price, image_url, category_id)
SELECT 'ASH-CPVC-1IN-3M',
       'Ashirvad CPVC Pipe 1 Inch (3m)',
       'Ashirvad FlowGuard Plus SDR-11 CPVC hot and cold water pipe, 1 inch diameter, 3 meter length.',
       385.00,
       NULL,
       c.id
FROM categories c
WHERE c.name = 'Pipes'
  AND NOT EXISTS (SELECT 1 FROM products WHERE sku = 'ASH-CPVC-1IN-3M');

INSERT INTO products (sku, name, description, price, image_url, category_id)
SELECT 'CPVC-ELB90-1IN',
       'CPVC 90° Elbow 1 Inch',
       'Precision-molded Ashirvad CPVC 90-degree elbow fitting for leak-proof 1 inch water lines.',
       42.00,
       NULL,
       c.id
FROM categories c
WHERE c.name = 'Fittings'
  AND NOT EXISTS (SELECT 1 FROM products WHERE sku = 'CPVC-ELB90-1IN');

INSERT INTO products (sku, name, description, price, image_url, category_id)
SELECT 'BRS-BV-34IN',
       'Brass Ball Valve 3/4 Inch',
       'Heavy-duty forged brass quarter-turn ball valve with full-port flow for main line shut-off.',
       295.00,
       NULL,
       c.id
FROM categories c
WHERE c.name = 'Valves'
  AND NOT EXISTS (SELECT 1 FROM products WHERE sku = 'BRS-BV-34IN');

INSERT INTO products (sku, name, description, price, image_url, category_id)
SELECT 'CHR-AV-12IN',
       'Chrome Angle Valve 1/2 Inch',
       'Rust-resistant chrome-plated brass angle valve suitable for wash basins, geysers, and cisterns.',
       240.00,
       NULL,
       c.id
FROM categories c
WHERE c.name = 'Valves'
  AND NOT EXISTS (SELECT 1 FROM products WHERE sku = 'CHR-AV-12IN');

INSERT INTO products (sku, name, description, price, image_url, category_id)
SELECT 'PTFE-TAPE-12M',
       'PTFE Teflon Thread Seal Tape',
       'High-density PTFE plumber thread seal tape (12mm x 10m) for watertight threaded joints.',
       35.00,
       NULL,
       c.id
FROM categories c
WHERE c.name = 'Sealants & Adhesives'
  AND NOT EXISTS (SELECT 1 FROM products WHERE sku = 'PTFE-TAPE-12M');

INSERT INTO products (sku, name, description, price, image_url, category_id)
SELECT 'CPVC-SOLV-100ML',
       'CPVC Solvent Cement (100ml)',
       'Fast-setting medium-bodied yellow CPVC solvent cement tin with applicator brush (100ml).',
       165.00,
       NULL,
       c.id
FROM categories c
WHERE c.name = 'Sealants & Adhesives'
  AND NOT EXISTS (SELECT 1 FROM products WHERE sku = 'CPVC-SOLV-100ML');
