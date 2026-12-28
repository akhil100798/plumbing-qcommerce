// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  listCodLedger: vi.fn(),
  remitCodLedgerEntry: vi.fn(),
}));

vi.mock("@/services/financeService", () => ({
  listCodLedger: mocks.listCodLedger,
  remitCodLedgerEntry: mocks.remitCodLedgerEntry,
}));

import CodLedgerPage from "./page";

describe("admin COD cash ledger page", () => {
  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it("renders loading state initially and empty state when no entries exist", async () => {
    let resolveFn!: (v: unknown[]) => void;
    mocks.listCodLedger.mockReturnValue(new Promise((res) => { resolveFn = res; }));

    render(<CodLedgerPage />);
    expect(screen.getByText("Loading COD cash ledger...")).toBeTruthy();

    resolveFn([]);
    expect(await screen.findByText("No COD cash-collection entries recorded yet.")).toBeTruthy();
  });

  it("renders error banner and retries on click", async () => {
    mocks.listCodLedger
      .mockRejectedValueOnce(new Error("Backend unreachable"))
      .mockResolvedValueOnce([]);

    render(<CodLedgerPage />);
    expect(await screen.findByText("Backend unreachable")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Retry" }));
    expect(await screen.findByText("No COD cash-collection entries recorded yet.")).toBeTruthy();
    expect(mocks.listCodLedger).toHaveBeenCalledTimes(2);
  });

  it("shows Mark Remitted only on COLLECTED_BY_PARTNER rows inside overflow-x-auto wrapper", async () => {
    mocks.listCodLedger.mockResolvedValue([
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
      {
        id: 2,
        partnerId: 21,
        serviceOrderId: 102,
        amountGross: 500,
        commissionAmount: 50,
        netOwedToPlatform: 50,
        status: "REMITTED",
        collectedAt: "2026-12-28T09:00:00Z",
        remittedAt: "2026-12-28T11:00:00Z",
      },
    ]);

    render(<CodLedgerPage />);
    await screen.findByText("#101");

    const table = screen.getByRole("table");
    const wrapper = table.parentElement;
    expect(
      wrapper?.style.overflowX === "auto" || wrapper?.classList.contains("overflow-x-auto")
    ).toBe(true);
    expect(screen.getAllByRole("button", { name: "Mark Remitted" })).toHaveLength(1);
  });

  it("disables button while remit is in-flight and updates row on 200", async () => {
    const entry = {
      id: 1,
      partnerId: 20,
      serviceOrderId: 101,
      amountGross: 850,
      commissionAmount: 85,
      netOwedToPlatform: 85,
      status: "COLLECTED_BY_PARTNER",
      collectedAt: "2026-12-28T10:00:00Z",
    };
    mocks.listCodLedger.mockResolvedValue([entry]);

    let resolveRemit!: (v: unknown) => void;
    mocks.remitCodLedgerEntry.mockReturnValue(new Promise((res) => { resolveRemit = res; }));

    render(<CodLedgerPage />);
    const btn = await screen.findByRole("button", { name: "Mark Remitted" });
    fireEvent.click(btn);

    const savingBtn = await screen.findByRole("button", { name: "Saving..." });
    expect((savingBtn as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(savingBtn);
    expect(mocks.remitCodLedgerEntry).toHaveBeenCalledTimes(1);

    resolveRemit({ ...entry, status: "REMITTED", remittedAt: "2026-12-28T12:00:00Z" });
    await waitFor(() => {
      expect(screen.queryByRole("button", { name: "Mark Remitted" })).toBeNull();
      expect(screen.getByText("REMITTED")).toBeTruthy();
    });
  });

  it("surfaces 409 conflict error banner without losing row state", async () => {
    mocks.listCodLedger.mockResolvedValue([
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
    ]);
    mocks.remitCodLedgerEntry.mockRejectedValue(new Error("COD ledger entry is already remitted"));

    render(<CodLedgerPage />);
    fireEvent.click(await screen.findByRole("button", { name: "Mark Remitted" }));

    expect(await screen.findByRole("alert")).toBeTruthy();
    expect(screen.getByText("COD ledger entry is already remitted")).toBeTruthy();
    expect(screen.getByText("COLLECTED_BY_PARTNER")).toBeTruthy();
  });
});
