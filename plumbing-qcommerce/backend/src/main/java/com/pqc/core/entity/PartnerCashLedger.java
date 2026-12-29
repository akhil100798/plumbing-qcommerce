package com.pqc.core.entity;

import jakarta.persistence.*;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.time.LocalDateTime;

@Entity
@Table(name = "partner_cash_ledger")
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class PartnerCashLedger {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "partner_id", nullable = false)
    private Long partnerId;

    @Column(name = "service_order_id", nullable = false, unique = true)
    private Long serviceOrderId;

    @Column(name = "amount_gross", nullable = false, precision = 19, scale = 2)
    private BigDecimal amountGross;

    @Column(name = "commission_amount", nullable = false, precision = 19, scale = 2)
    private BigDecimal commissionAmount;

    @Column(name = "net_owed_to_platform", nullable = false, precision = 19, scale = 2)
    private BigDecimal netOwedToPlatform;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 32)
    private PartnerCashLedgerStatus status;

    @Column(name = "collected_at", nullable = false)
    private LocalDateTime collectedAt;

    @Column(name = "remitted_at")
    private LocalDateTime remittedAt;

    @Column(columnDefinition = "TEXT")
    private String notes;

    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;

    @Column(name = "updated_at", nullable = false)
    private LocalDateTime updatedAt;

    @PrePersist
    protected void onCreate() {
        LocalDateTime now = LocalDateTime.now();
        if (this.collectedAt == null) this.collectedAt = now;
        if (this.status == null) this.status = PartnerCashLedgerStatus.COLLECTED_BY_PARTNER;
        this.createdAt = now;
        this.updatedAt = now;
    }

    @PreUpdate
    protected void onUpdate() {
        this.updatedAt = LocalDateTime.now();
    }
}
