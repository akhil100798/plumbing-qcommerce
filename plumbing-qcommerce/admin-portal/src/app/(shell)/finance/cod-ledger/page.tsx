"use client";

import { useCallback, useEffect, useState } from "react";
import {
  listCodLedger,
  remitCodLedgerEntry,
  type PartnerCashLedgerEntry,
} from "@/services/financeService";

function formatInr(amount: number) {
  return `₹${Number(amount || 0).toFixed(2)}`;
}

function formatDate(iso?: string | null) {
  if (!iso) return "—";
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleString("en-IN");
}

export default function CodLedgerPage() {
  const [entries, setEntries] = useState<PartnerCashLedgerEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [remittingId, setRemittingId] = useState<number | null>(null);

  const loadLedger = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await listCodLedger();
      setEntries(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load COD cash ledger.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadLedger();
  }, [loadLedger]);

  async function handleRemit(entryId: number) {
    setRemittingId(entryId);
    setError(null);
    try {
      const updated = await remitCodLedgerEntry(entryId, "Remitted via Admin COD Ledger");
      setEntries((prev) => prev.map((row) => (row.id === entryId ? updated : row)));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to mark COD entry as remitted.");
    } finally {
      setRemittingId(null);
    }
  }

  return (
    <div className="stack-lg">
      <div className="section-header" style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <div>
          <h1 className="page-title">COD Cash Ledger</h1>
          <p className="muted-copy">Track partner-collected cash-in-hand and platform remittance status.</p>
        </div>
        <button type="button" className="button button-secondary" onClick={() => void loadLedger()} disabled={loading}>
          Refresh
        </button>
      </div>

      {error ? (
        <div role="alert" className="glass-card" style={{ padding: 16, border: "1px solid #ef4444", color: "#fca5a5", display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
          <span>{error}</span>
          <button type="button" className="button button-secondary" onClick={() => void loadLedger()}>
            Retry
          </button>
        </div>
      ) : null}

      {loading ? (
        <div className="glass-card" style={{ padding: 24 }}>Loading COD cash ledger...</div>
      ) : entries.length === 0 ? (
        <div className="glass-card" style={{ padding: 24 }}>
          No COD cash-collection entries recorded yet.
        </div>
      ) : (
        <div className="glass-card" style={{ overflowX: "auto" }}>
          <table className="data-table" style={{ width: "100%", borderCollapse: "collapse" }}>
            <thead>
              <tr>
                <th>Order #</th>
                <th>Partner ID</th>
                <th>Gross (₹)</th>
                <th>Commission (₹)</th>
                <th>Net Owed (₹)</th>
                <th>Status</th>
                <th>Collected At</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {entries.map((row) => (
                <tr key={row.id}>
                  <td>#{row.serviceOrderId}</td>
                  <td>{row.partnerId}</td>
                  <td>{formatInr(row.amountGross)}</td>
                  <td>{formatInr(row.commissionAmount)}</td>
                  <td>{formatInr(row.netOwedToPlatform)}</td>
                  <td>{row.status}</td>
                  <td>{formatDate(row.collectedAt)}</td>
                  <td>
                    {row.status === "COLLECTED_BY_PARTNER" ? (
                      <button
                        type="button"
                        className="button button-primary"
                        disabled={remittingId === row.id}
                        onClick={() => void handleRemit(row.id)}
                      >
                        {remittingId === row.id ? "Saving..." : "Mark Remitted"}
                      </button>
                    ) : (
                      <span className="muted-copy">
                        {row.remittedAt ? `Remitted ${formatDate(row.remittedAt)}` : "Settled"}
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
