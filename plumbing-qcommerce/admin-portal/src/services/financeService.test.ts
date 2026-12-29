import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  apiRequest: vi.fn(),
}));

vi.mock("./apiClient", () => ({
  apiRequest: mocks.apiRequest,
}));

import { listCodLedger, remitCodLedgerEntry } from "./financeService";

describe("admin financeService COD ledger", () => {
  beforeEach(() => vi.clearAllMocks());

  it("listCodLedger returns parsed ledger entries on 200 and passes optional status filter", async () => {
    const entries = [
      {
        id: 1,
        partnerId: 20,
        serviceOrderId: 101,
        amountGross: 850,
        commissionAmount: 85,
        netOwedToPlatform: 85,
        status: "COLLECTED_BY_PARTNER",
        collectedAt: "2026-12-28T10:00:00Z",
      },
    ];
    mocks.apiRequest.mockResolvedValue(entries);

    const all = await listCodLedger();
    expect(mocks.apiRequest).toHaveBeenCalledWith("/api/v1/admin/finance/cod-ledger");
    expect(all).toEqual(entries);

    await listCodLedger("COLLECTED_BY_PARTNER");
    expect(mocks.apiRequest).toHaveBeenCalledWith(
      "/api/v1/admin/finance/cod-ledger?status=COLLECTED_BY_PARTNER"
    );
  });

  it("listCodLedger propagates a clear error message on failure", async () => {
    mocks.apiRequest.mockRejectedValue(new Error("Forbidden: FINANCE_ADMIN required"));
    await expect(listCodLedger()).rejects.toThrow("Forbidden: FINANCE_ADMIN required");
  });

  it("remitCodLedgerEntry sends POST with trimmed notes and returns updated REMITTED row on 200", async () => {
    const updated = {
      id: 7,
      partnerId: 20,
      serviceOrderId: 101,
      amountGross: 850,
      commissionAmount: 85,
      netOwedToPlatform: 85,
      status: "REMITTED",
      remittedAt: "2026-12-28T12:00:00Z",
    };
    mocks.apiRequest.mockResolvedValue(updated);

    const res = await remitCodLedgerEntry(7, "  bank ref #123  ");
    expect(mocks.apiRequest).toHaveBeenCalledWith("/api/v1/admin/finance/cod-ledger/7/remit", {
      method: "POST",
      body: { notes: "bank ref #123" },
    });
    expect(res.status).toBe("REMITTED");
  });

  it("remitCodLedgerEntry omits blank notes", async () => {
    mocks.apiRequest.mockResolvedValue({ id: 7, status: "REMITTED" });
    await remitCodLedgerEntry(7, "   ");
    expect(mocks.apiRequest).toHaveBeenCalledWith("/api/v1/admin/finance/cod-ledger/7/remit", {
      method: "POST",
      body: { notes: undefined },
    });
  });

  it("remitCodLedgerEntry surfaces HTTP 409 conflict and network failures cleanly", async () => {
    mocks.apiRequest.mockRejectedValueOnce({
      response: { status: 409, data: { message: "COD ledger entry is already remitted" } },
    });
    await expect(remitCodLedgerEntry(7)).rejects.toMatchObject({
      response: { status: 409, data: { message: "COD ledger entry is already remitted" } },
    });

    mocks.apiRequest.mockRejectedValueOnce(new Error("Network Error"));
    await expect(remitCodLedgerEntry(7)).rejects.toThrow("Network Error");
  });
});
