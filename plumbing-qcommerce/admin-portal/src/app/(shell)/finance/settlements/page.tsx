"use client";

import { useCallback, useEffect, useState } from "react";
import StatusBadge from "@/components/admin-shell/StatusBadge";
import { listStoreSettlements, type StoreSettlementSummary } from "@/services/financeService";
import { currency, financeTone, formatDate } from "../financeHelpers";

export default function StoreSettlementsPage() {
  const [rows, setRows] = useState<StoreSettlementSummary[]>([]);
  const [status, setStatus] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadSettlements = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await listStoreSettlements({ status, size: 50 });
      setRows(res.content || []);
    } catch (err) {
      setRows([]);
      setError(err instanceof Error ? err.message : "Failed to load store settlements");
    } finally {
      setLoading(false);
    }
  }, [status]);

  useEffect(() => {
    void loadSettlements();
  }, [loadSettlements]);

  return (
    <section className="panel">
      <div className="page-header">
        <div>
          <h1 className="page-title">Store Settlements</h1>
          <p className="page-subtitle">Gross, commission, and net payable by store.</p>
        </div>
        <select className="field-input" value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="">All</option>
          <option value="PENDING">PENDING</option>
          <option value="PAID">PAID</option>
          <option value="FAILED">FAILED</option>
        </select>
      </div>

      {error ? (
        <div className="field-error" style={{ marginBottom: 12 }}>
          {error}{" "}
          <button type="button" className="button button-secondary" onClick={() => void loadSettlements()}>
            Retry
          </button>
        </div>
      ) : null}

      <div className="table-shell">
        <table className="table">
          <thead>
            <tr>
              <th>Settlement</th>
              <th>Store</th>
              <th>Gross</th>
              <th>Commission</th>
              <th>Net</th>
              <th>Status</th>
              <th>Paid</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={7}>Loading settlements...</td>
              </tr>
            ) : rows.length === 0 ? (
              <tr>
                <td colSpan={7}>No settlements found.</td>
              </tr>
            ) : (
              rows.map((x) => (
                <tr key={x.settlementId}>
                  <td>#{x.settlementId}</td>
                  <td>{x.storeName}</td>
                  <td>{currency(x.grossAmount)}</td>
                  <td>{currency(x.commissionAmount)}</td>
                  <td>{currency(x.netAmount)}</td>
                  <td>
                    <StatusBadge tone={financeTone(x.status)}>{x.status}</StatusBadge>
                  </td>
                  <td>{formatDate(x.paidAt)}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}
