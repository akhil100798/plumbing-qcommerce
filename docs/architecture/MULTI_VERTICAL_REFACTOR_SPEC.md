# FixKart Multi-Vertical Refactor Spec (`V39+`)

**Status:** Design Spec — execute **after** P0 Batches 1–4 are deployed and certified on staging.  
**Goal:** Evolve FixKart from single-trade (`PLUMBER`) into a multi-city, multi-vertical home-services + hyperlocal Q-commerce platform (`Vertical → Category → ServiceSKU → AddonSKU`) with **zero downtime** and full backward compatibility.

---

## 1. Target Taxonomy Schema (`V39__add_multi_vertical_taxonomy.sql`)

```sql
CREATE TABLE cities (
    id BIGSERIAL PRIMARY KEY,
    code VARCHAR(64) NOT NULL UNIQUE,      -- e.g. 'hyderabad', 'bengaluru'
    name VARCHAR(120) NOT NULL,
    country_code VARCHAR(8) NOT NULL DEFAULT 'IN',
    currency VARCHAR(8) NOT NULL DEFAULT 'INR',
    timezone VARCHAR(64) NOT NULL DEFAULT 'Asia/Kolkata',
    active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE service_zones (
    id BIGSERIAL PRIMARY KEY,
    city_id BIGINT NOT NULL REFERENCES cities(id),
    code VARCHAR(64) NOT NULL,
    name VARCHAR(120) NOT NULL,
    center_lat DOUBLE PRECISION,
    center_lng DOUBLE PRECISION,
    radius_km DOUBLE PRECISION NOT NULL DEFAULT 10,
    active BOOLEAN NOT NULL DEFAULT TRUE,
    UNIQUE (city_id, code)
);

CREATE TABLE service_verticals (
    id BIGSERIAL PRIMARY KEY,
    code VARCHAR(64) NOT NULL UNIQUE,      -- 'PLUMBING', 'ELECTRICAL', 'AC_APPLIANCE', 'CLEANING'
    display_name VARCHAR(120) NOT NULL,
    active BOOLEAN NOT NULL DEFAULT TRUE,
    sort_order INT NOT NULL DEFAULT 0
);

CREATE TABLE service_categories (
    id BIGSERIAL PRIMARY KEY,
    vertical_id BIGINT NOT NULL REFERENCES service_verticals(id),
    code VARCHAR(64) NOT NULL UNIQUE,
    display_name VARCHAR(120) NOT NULL,
    intake_schema_json JSONB,              -- Dynamic intake form schema
    active BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE service_skus (
    id BIGSERIAL PRIMARY KEY,
    category_id BIGINT NOT NULL REFERENCES service_categories(id),
    code VARCHAR(64) NOT NULL UNIQUE,
    name VARCHAR(160) NOT NULL,
    base_inspection_fee NUMERIC(12,2) NOT NULL DEFAULT 0,
    duration_minutes INT NOT NULL DEFAULT 45,
    warranty_days INT NOT NULL DEFAULT 30,
    active BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE service_addon_skus (
    id BIGSERIAL PRIMARY KEY,
    service_sku_id BIGINT NOT NULL REFERENCES service_skus(id),
    code VARCHAR(64) NOT NULL UNIQUE,
    name VARCHAR(160) NOT NULL,
    unit_price NUMERIC(12,2) NOT NULL,
    active BOOLEAN NOT NULL DEFAULT TRUE
);
```

---

## 2. Multi-City & Partner Skill Schema (`V40__add_city_zone_and_partner_skills.sql`)

- Add nullable columns first (expand phase — zero locking downtime):
  - `users`: `city_id BIGINT REFERENCES cities(id)`, `primary_zone_id BIGINT REFERENCES service_zones(id)`
  - `stores`: `city_id BIGINT REFERENCES cities(id)`, `zone_id BIGINT REFERENCES service_zones(id)`
  - `service_orders`: `city_id BIGINT REFERENCES cities(id)`, `zone_id BIGINT REFERENCES service_zones(id)`, `vertical_code VARCHAR(64)`, `service_sku_id BIGINT REFERENCES service_skus(id)`, `intake_answers_json JSONB`, `scheduled_for TIMESTAMP`
- Create `partner_skills`:
  ```sql
  CREATE TABLE partner_skills (
      id BIGSERIAL PRIMARY KEY,
      user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      vertical_code VARCHAR(64) NOT NULL REFERENCES service_verticals(code),
      city_id BIGINT REFERENCES cities(id),
      kyc_verified BOOLEAN NOT NULL DEFAULT FALSE,
      active BOOLEAN NOT NULL DEFAULT TRUE,
      UNIQUE (user_id, vertical_code)
  );
  ```

---

## 3. Zero-Downtime `PLUMBER` → `SERVICE_PARTNER` Migration (Expand / Dual-Write / Contract)

1. **Phase 1 — Expand (`V41`):**
   - Expand `users.role` CHECK constraint to allow **both** `PLUMBER` and `SERVICE_PARTNER` (and `PLUMBER_MANAGER` + `PARTNER_MANAGER`).
   - Add API aliases (`/api/v1/partners/**` alongside `/api/v1/plumbers/**`, normalized role checks in `SecurityConfig` and `edge-service/middleware/authMiddleware.js`).
2. **Phase 2 — Backfill & Dual-Write:**
   - Seed `cities` (`hyderabad`), `service_verticals` (`PLUMBING`), and backfill `partner_skills` for all existing `role = 'PLUMBER'` users.
   - Update new order writes to populate `city_id`, `zone_id`, and `vertical_code` (defaulting to `hyderabad` / `PLUMBING`).
   - Dual-publish worker locations to `geo:{city_id}:{skill_code}` (already supported by Batch 2 `redisService.buildGeoKey`).
3. **Phase 3 — Read Switch:**
   - Switch dispatch, admin portal, and mobile apps to read from `geo:{city_id}:{skill_code}`, `partner_skills`, and `service_skus`.
   - Remove hardcoded `PLUMBER_COLLECTING_PRODUCTS` / `PLUMBER_AT_STORE` strings in UI copy via display-label mapper while keeping DB enum compatibility.
4. **Phase 4 — Contract (only after 100% client upgrade):**
   - Migrate remaining `role = 'PLUMBER'` rows to `SERVICE_PARTNER`.
   - Enforce `NOT NULL` on `city_id` and `vertical_code`.
   - Deprecate flat Redis keys `plumbers_location` and `delivery_partners_location`.

---

## 4. Launch Gate for Vertical #2 (Electrical / AC / Cleaning)

Do **not** enable Vertical #2 in production until:
- Every city/zone query filters by `city_id` and `vertical_code`.
- Store-assisted workflows are optional per `service_sku` (Cleaning requires no store pickup).
- Admin portal ships City / Zone / Vertical / SKU CRUD screens gated by fine-grained `permissions[]`.
