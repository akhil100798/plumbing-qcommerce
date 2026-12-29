package com.pqc.core.service;

import com.pqc.core.entity.OrderStatus;
import com.pqc.core.entity.PartnerCashLedger;
import com.pqc.core.entity.PartnerCashLedgerStatus;
import com.pqc.core.entity.PaymentOperation;
import com.pqc.core.entity.PaymentOperationStatus;
import com.pqc.core.entity.Role;
import com.pqc.core.entity.ServiceOrder;
import com.pqc.core.entity.ServiceOrderStatusHistory;
import com.pqc.core.repository.PartnerCashLedgerRepository;
import com.pqc.core.repository.PaymentOperationRepository;
import com.pqc.core.repository.ServiceOrderRepository;
import com.pqc.core.repository.ServiceOrderStatusHistoryRepository;
import com.pqc.core.security.CurrentUser;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

@Service
@RequiredArgsConstructor
public class CodLedgerService {

    private final ServiceOrderRepository orderRepository;
    private final PartnerCashLedgerRepository ledgerRepository;
    private final PaymentOperationRepository paymentOperationRepository;
    private final ServiceOrderStatusHistoryRepository historyRepository;
    private final CurrentUser currentUser;

    @Transactional
    public PartnerCashLedger confirmCashCollected(Long serviceOrderId, String notes) {
        var actor = currentUser.require();
        if (actor.getRole() != Role.PLUMBER) {
            throw new AccessDeniedException("Only the assigned service partner may confirm COD cash collection");
        }

        ServiceOrder order = orderRepository.findByIdForUpdate(serviceOrderId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Service order not found"));

        if (order.getPlumber() == null || !order.getPlumber().getId().equals(actor.getId())) {
            throw new AccessDeniedException("Only the owning service partner may confirm COD collection for this order");
        }

        if (order.getStatus() == OrderStatus.PAID || ledgerRepository.existsByServiceOrderId(serviceOrderId)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "COD payment already collected for this order");
        }

        if (order.getStatus() != OrderStatus.COD_PENDING) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Order must be in COD_PENDING status to confirm cash collection (current: " + order.getStatus() + ")"
            );
        }

        BigDecimal amountGross = order.getTotalAmount() != null ? order.getTotalAmount() : BigDecimal.ZERO;
        BigDecimal commission = order.getPlatformFee() != null ? order.getPlatformFee() : BigDecimal.ZERO;
        BigDecimal netOwedToPlatform = commission;

        PartnerCashLedger entry = ledgerRepository.save(PartnerCashLedger.builder()
                .partnerId(actor.getId())
                .serviceOrderId(order.getId())
                .amountGross(amountGross)
                .commissionAmount(commission)
                .netOwedToPlatform(netOwedToPlatform)
                .status(PartnerCashLedgerStatus.COLLECTED_BY_PARTNER)
                .collectedAt(LocalDateTime.now())
                .notes(notes)
                .build());

        order.setStatus(OrderStatus.PAID);
        orderRepository.save(order);

        paymentOperationRepository.findByServiceOrderId(order.getId()).ifPresent(op -> {
            if (op.getStatus() != PaymentOperationStatus.CAPTURED) {
                op.setStatus(PaymentOperationStatus.CAPTURED);
                paymentOperationRepository.save(op);
            }
        });

        historyRepository.save(ServiceOrderStatusHistory.builder()
                .serviceOrderId(order.getId())
                .previousStatus(OrderStatus.COD_PENDING.name())
                .newStatus(OrderStatus.PAID.name())
                .actorId(actor.getId())
                .actorRole(Role.PLUMBER.name())
                .reason("COD cash collected and confirmed by partner (Ledger #" + entry.getId() + ", Gross: " + amountGross + ")")
                .build());

        return entry;
    }

    @Transactional(readOnly = true)
    public List<PartnerCashLedger> listLedger(PartnerCashLedgerStatus status) {
        if (status != null) {
            return ledgerRepository.findByStatusOrderByCollectedAtDesc(status);
        }
        return ledgerRepository.findAllByOrderByCollectedAtDesc();
    }

    @Transactional
    public PartnerCashLedger remitLedgerEntry(Long ledgerId, String notes) {
        PartnerCashLedger entry = ledgerRepository.findById(ledgerId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "COD ledger entry not found"));

        if (entry.getStatus() == PartnerCashLedgerStatus.REMITTED) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "COD ledger entry is already remitted");
        }

        entry.setStatus(PartnerCashLedgerStatus.REMITTED);
        entry.setRemittedAt(LocalDateTime.now());
        if (notes != null && !notes.isBlank()) {
            entry.setNotes(notes.trim());
        }
        return ledgerRepository.save(entry);
    }
}
