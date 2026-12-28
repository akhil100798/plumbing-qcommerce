package com.pqc.core.service;

import com.pqc.core.dto.PaymentRequest;
import com.pqc.core.dto.PaymentResponse;
import com.pqc.core.entity.OrderStatus;
import com.pqc.core.entity.PartnerCashLedger;
import com.pqc.core.entity.PartnerCashLedgerStatus;
import com.pqc.core.entity.PaymentOperation;
import com.pqc.core.entity.PaymentOperationStatus;
import com.pqc.core.entity.Role;
import com.pqc.core.entity.ServiceOrder;
import com.pqc.core.entity.User;
import com.pqc.core.repository.PartnerCashLedgerRepository;
import com.pqc.core.repository.PaymentOperationRepository;
import com.pqc.core.repository.ServiceOrderRepository;
import com.pqc.core.repository.ServiceOrderStatusHistoryRepository;
import com.pqc.core.security.CurrentUser;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class CodLedgerServiceTest {

    @Mock private ServiceOrderRepository orderRepository;
    @Mock private PartnerCashLedgerRepository ledgerRepository;
    @Mock private PaymentOperationRepository paymentOperationRepository;
    @Mock private ServiceOrderStatusHistoryRepository historyRepository;
    @Mock private CurrentUser currentUser;
    @Mock private CodPaymentGatewayAdapter codAdapter;
    @Mock private LaunchPolicyService launchPolicyService;
    @Mock private PaymentOperationService operationService;
    @Mock private PaymentFinalizationService finalizationService;

    @Test
    void customerCodPayment_setsCodPendingAndNeverCallsFinalizeCapture() {
        User customer = User.builder().id(10L).role(Role.CUSTOMER).build();
        ServiceOrder order = ServiceOrder.builder()
                .id(100L)
                .customer(customer)
                .status(OrderStatus.COMPLETED)
                .totalAmount(new BigDecimal("650.00"))
                .build();
        PaymentOperation op = PaymentOperation.builder()
                .id(55L)
                .serviceOrderId(100L)
                .status(PaymentOperationStatus.CAPTURE_IN_PROGRESS)
                .idempotencyKey("idem-100")
                .build();

        when(orderRepository.findById(100L)).thenReturn(Optional.of(order));
        when(currentUser.require()).thenReturn(customer);
        when(launchPolicyService.authoritativeCurrency()).thenReturn("INR");
        when(operationService.getOrCreate(100L, new BigDecimal("650.00"), "INR")).thenReturn(op);
        when(operationService.claimCapture(op)).thenReturn(new PaymentOperationService.CaptureClaim(op, true));
        when(codAdapter.capturePayment(eq(100L), eq(new BigDecimal("650.00")), eq("COD"), eq("INR"), eq("idem-100")))
                .thenReturn("cod_tx_100_abc");

        PaymentService paymentService = new PaymentService(
                orderRepository, codAdapter, currentUser, launchPolicyService, operationService, finalizationService
        );
        PaymentResponse resp = paymentService.processPayment(PaymentRequest.builder()
                .orderId(100L)
                .paymentMethodId("COD")
                .currency("INR")
                .amount(new BigDecimal("650.00"))
                .build());

        assertThat(resp.getStatus()).isEqualTo("COD_PENDING");
        verify(finalizationService).markCodPending(55L, "cod_tx_100_abc");
        verify(finalizationService, never()).finalizeCapture(any(), any());
    }

    @Test
    void onlyOwningPartnerCanConfirmCodCollected() {
        User otherPlumber = User.builder().id(99L).role(Role.PLUMBER).build();
        User assignedPlumber = User.builder().id(20L).role(Role.PLUMBER).build();
        ServiceOrder order = ServiceOrder.builder()
                .id(101L)
                .plumber(assignedPlumber)
                .status(OrderStatus.COD_PENDING)
                .totalAmount(new BigDecimal("500.00"))
                .build();

        when(currentUser.require()).thenReturn(otherPlumber);
        when(orderRepository.findByIdForUpdate(101L)).thenReturn(Optional.of(order));

        CodLedgerService service = new CodLedgerService(
                orderRepository, ledgerRepository, paymentOperationRepository, historyRepository, currentUser
        );

        assertThatThrownBy(() -> service.confirmCashCollected(101L, "collected"))
                .isInstanceOf(AccessDeniedException.class);
        verify(ledgerRepository, never()).save(any());
    }

    @Test
    void doubleCollectionReturnsConflict409() {
        User assignedPlumber = User.builder().id(20L).role(Role.PLUMBER).build();
        ServiceOrder order = ServiceOrder.builder()
                .id(102L)
                .plumber(assignedPlumber)
                .status(OrderStatus.PAID)
                .totalAmount(new BigDecimal("500.00"))
                .build();

        when(currentUser.require()).thenReturn(assignedPlumber);
        when(orderRepository.findByIdForUpdate(102L)).thenReturn(Optional.of(order));

        CodLedgerService service = new CodLedgerService(
                orderRepository, ledgerRepository, paymentOperationRepository, historyRepository, currentUser
        );

        assertThatThrownBy(() -> service.confirmCashCollected(102L, "dup"))
                .isInstanceOf(ResponseStatusException.class)
                .satisfies(ex -> assertThat(((ResponseStatusException) ex).getStatusCode()).isEqualTo(HttpStatus.CONFLICT));
    }

    @Test
    void confirmCashCollectedCreatesExactLedgerEntryAndMarksPaid() {
        User assignedPlumber = User.builder().id(20L).role(Role.PLUMBER).build();
        ServiceOrder order = ServiceOrder.builder()
                .id(103L)
                .plumber(assignedPlumber)
                .status(OrderStatus.COD_PENDING)
                .totalAmount(new BigDecimal("850.00"))
                .platformFee(new BigDecimal("85.00"))
                .build();
        PaymentOperation op = PaymentOperation.builder()
                .id(77L)
                .serviceOrderId(103L)
                .status(PaymentOperationStatus.INITIATED)
                .build();

        when(currentUser.require()).thenReturn(assignedPlumber);
        when(orderRepository.findByIdForUpdate(103L)).thenReturn(Optional.of(order));
        when(ledgerRepository.existsByServiceOrderId(103L)).thenReturn(false);
        when(ledgerRepository.save(any(PartnerCashLedger.class))).thenAnswer(inv -> {
            PartnerCashLedger e = inv.getArgument(0);
            e.setId(1L);
            return e;
        });
        when(paymentOperationRepository.findByServiceOrderId(103L)).thenReturn(Optional.of(op));

        CodLedgerService service = new CodLedgerService(
                orderRepository, ledgerRepository, paymentOperationRepository, historyRepository, currentUser
        );
        PartnerCashLedger saved = service.confirmCashCollected(103L, "cash in hand");

        assertThat(order.getStatus()).isEqualTo(OrderStatus.PAID);
        assertThat(op.getStatus()).isEqualTo(PaymentOperationStatus.CAPTURED);
        assertThat(saved.getStatus()).isEqualTo(PartnerCashLedgerStatus.COLLECTED_BY_PARTNER);
        assertThat(saved.getAmountGross()).isEqualByComparingTo("850.00");
        assertThat(saved.getCommissionAmount()).isEqualByComparingTo("85.00");
        assertThat(saved.getNetOwedToPlatform()).isEqualByComparingTo("85.00");
    }
}
