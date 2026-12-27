"use client";

import { useCallback, useEffect, useState } from "react";
import StatusBadge from "@/components/admin-shell/StatusBadge";
import { listPlumberPayouts, type PlumberPayoutSummary } from "@/services/financeService";
import { currency, financeTone, formatDate } from "../../financeHelpers";

export default function PlumberPayoutsPage() {
  const [rows, setRows] = useState<PlumberPayoutSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadPayouts = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await listPlumberPayouts(0, 50);
      setRows(res.content || []);
    } catch (err) {
      setRows([]);
      setError(err instanceof Error ? err.message : "Failed to load plumber payouts");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadPayouts();
  }, [loadPayouts]);

  return (
    <section className="panel">
      <div className="page-header">
        <div>
          <h1 className="page-title">Plumber Payouts</h1>
          <p className="page-subtitle">Completed jobs, gross earnings, platform commission, and net payout.</p>
        </div>
      </div>

      {error ? (
        <div className="field-error" style={{ marginBottom: 12 }}>
          {error}{" "}
          <button type="button" className="button button-secondary" onClick={() => void loadPayouts()}>
            Retry
          </button>
        </div>
      ) : null}

      <div className="table-shell">
        <table className="table">
          <thead>
            <tr>
              <th>Payout</th>
              <th>Plumber</th>
              <th>Jobs</th>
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
                <td colSpan={8}>Loading payouts...</td>
              </tr>
            ) : rows.length === 0 ? (
              <tr>
                <td colSpan={8}>No payouts found.</td>
              </tr>
            ) : (
              rows.map((x) => (
                <tr key={x.payoutId}>
                  <td>#{x.payoutId}</td>
                  <td>{x.plumberName}</td>
                  <td>{x.completedJobs}</td>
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
