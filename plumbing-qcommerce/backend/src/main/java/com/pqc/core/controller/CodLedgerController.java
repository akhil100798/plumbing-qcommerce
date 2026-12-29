package com.pqc.core.controller;

import com.pqc.core.entity.PartnerCashLedger;
import com.pqc.core.entity.PartnerCashLedgerStatus;
import com.pqc.core.service.CodLedgerService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequiredArgsConstructor
@Tag(name = "COD Cash Ledger", description = "Partner COD cash confirmation and admin remittance reconciliation")
public class CodLedgerController {

    private final CodLedgerService codLedgerService;

    @PostMapping("/api/v1/plumber/orders/{id}/cod-collected")
    @PreAuthorize("hasRole('PLUMBER')")
    @Operation(summary = "Confirm COD cash collected by the owning service partner")
    public ResponseEntity<PartnerCashLedger> confirmCodCollected(
            @PathVariable("id") Long serviceOrderId,
            @RequestBody(required = false) Map<String, String> body) {
        String notes = body != null ? body.get("notes") : null;
        return ResponseEntity.ok(codLedgerService.confirmCashCollected(serviceOrderId, notes));
    }

    @GetMapping("/api/v1/admin/finance/cod-ledger")
    @PreAuthorize("hasAnyRole('ADMIN', 'SUPER_ADMIN', 'FINANCE_ADMIN')")
    @Operation(summary = "List partner COD cash-in-hand ledger entries")
    public ResponseEntity<List<PartnerCashLedger>> listCodLedger(
            @RequestParam(value = "status", required = false) PartnerCashLedgerStatus status) {
        return ResponseEntity.ok(codLedgerService.listLedger(status));
    }

    @PostMapping("/api/v1/admin/finance/cod-ledger/{id}/remit")
    @PreAuthorize("hasAnyRole('ADMIN', 'SUPER_ADMIN', 'FINANCE_ADMIN')")
    @Operation(summary = "Mark a partner COD ledger entry as remitted to FixKart")
    public ResponseEntity<PartnerCashLedger> remitCodLedgerEntry(
            @PathVariable("id") Long ledgerId,
            @RequestBody(required = false) Map<String, String> body) {
        String notes = body != null ? body.get("notes") : null;
        return ResponseEntity.ok(codLedgerService.remitLedgerEntry(ledgerId, notes));
    }
}
