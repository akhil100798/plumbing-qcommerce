package com.pqc.core.controller;

import com.pqc.core.dto.PaymentRequest;
import com.pqc.core.entity.OrderStatus;
import com.pqc.core.entity.Role;
import com.pqc.core.entity.ServiceOrder;
import com.pqc.core.entity.User;
import com.pqc.core.repository.PartnerCashLedgerRepository;
import com.pqc.core.repository.PaymentOperationRepository;
import com.pqc.core.repository.ServiceOrderRepository;
import com.pqc.core.repository.ServiceOrderStatusHistoryRepository;
import com.pqc.core.security.CurrentUser;
import com.pqc.core.service.CodLedgerService;
import com.pqc.core.service.CodPaymentGatewayAdapter;
import com.pqc.core.service.LaunchPolicyService;
import com.pqc.core.service.PaymentOperationService;
import com.pqc.core.service.PaymentService;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.util.Map;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

class CodInitiatePersistPendingTest {

    @Test
    void codInitiatePersistsCodPendingAndEnablesCodCollectedThen409OnDuplicate() {
        User customer = User.builder().id(2L).role(Role.CUSTOMER).email("c@test.local").build();
        User plumber = User.builder().id(3L).role(Role.PLUMBER).email("p@test.local").build();

        ServiceOrder order = ServiceOrder.builder()
                .id(3L)
                .customer(customer)
                .plumber(plumber)
                .status(OrderStatus.COMPLETED)
                .totalAmount(new BigDecimal("200.00"))
                .platformFee(new BigDecimal("50.00"))
                .build();

        ServiceOrderRepository orderRepo = mock(ServiceOrderRepository.class);
        when(orderRepo.findById(3L)).thenReturn(Optional.of(order));
        when(orderRepo.findByIdForUpdate(3L)).thenReturn(Optional.of(order));
        when(orderRepo.save(any(ServiceOrder.class))).thenAnswer(inv -> inv.getArgument(0));

        CurrentUser currentUser = mock(CurrentUser.class);
        when(currentUser.require()).thenReturn(customer);

        LaunchPolicyService launchPolicy = mock(LaunchPolicyService.class);
        when(launchPolicy.authoritativeCurrency()).thenReturn("INR");

        CodPaymentGatewayAdapter codAdapter = new CodPaymentGatewayAdapter(
                orderRepo, mock(ServiceOrderStatusHistoryRepository.class));

        PaymentController paymentController = new PaymentController(
                mock(PaymentService.class),
                mock(PaymentOperationService.class),
                null,
                orderRepo,
                currentUser,
                launchPolicy,
                codAdapter,
                null,
                null
        );

        PaymentRequest req = new PaymentRequest();
        req.setOrderId(3L);

        ResponseEntity<?> response = paymentController.initiateCheckout(req, null);
        assertEquals(HttpStatus.OK, response.getStatusCode());
        assertEquals(OrderStatus.COD_PENDING, order.getStatus());
        verify(orderRepo, times(1)).save(order);
        assertEquals("COD_PENDING", ((Map<?, ?>) response.getBody()).get("status"));

        // Re-initiating COD while already COD_PENDING is idempotent and does not re-save
        ResponseEntity<?> replay = paymentController.initiateCheckout(req, null);
        assertEquals(HttpStatus.OK, replay.getStatusCode());
        verify(orderRepo, times(1)).save(order);

        // Partner can now confirm cash collection -> transitions to PAID + creates ledger row
        when(currentUser.require()).thenReturn(plumber);
        PartnerCashLedgerRepository ledgerRepo = mock(PartnerCashLedgerRepository.class);
        when(ledgerRepo.existsByServiceOrderId(3L)).thenReturn(false);
        when(ledgerRepo.save(any())).thenAnswer(inv -> inv.getArgument(0));

        CodLedgerService ledgerService = new CodLedgerService(
                orderRepo,
                ledgerRepo,
                mock(PaymentOperationRepository.class),
                mock(ServiceOrderStatusHistoryRepository.class),
                currentUser);
        var ledger = ledgerService.confirmCashCollected(3L, "QA cash received");
        assertEquals(OrderStatus.PAID, order.getStatus());
        assertEquals(new BigDecimal("200.00"), ledger.getAmountGross());

        // Duplicate confirm returns 409 CONFLICT
        when(ledgerRepo.existsByServiceOrderId(3L)).thenReturn(true);
        ResponseStatusException conflict = assertThrows(
                ResponseStatusException.class,
                () -> ledgerService.confirmCashCollected(3L, "duplicate"));
        assertEquals(HttpStatus.CONFLICT, conflict.getStatusCode());
    }

    @Test
    void codInitiateDoesNotMutatePaidOrCancelledOrders() {
        User customer = User.builder().id(2L).role(Role.CUSTOMER).email("c@test.local").build();
        CurrentUser currentUser = mock(CurrentUser.class);
        when(currentUser.require()).thenReturn(customer);
        ServiceOrderRepository orderRepo = mock(ServiceOrderRepository.class);
        CodPaymentGatewayAdapter codAdapter = new CodPaymentGatewayAdapter(
                orderRepo, mock(ServiceOrderStatusHistoryRepository.class));

        PaymentController controller = new PaymentController(
                mock(PaymentService.class),
                mock(PaymentOperationService.class),
                null,
                orderRepo,
                currentUser,
                mock(LaunchPolicyService.class),
                codAdapter,
                null,
                null
        );

        for (OrderStatus terminal : new OrderStatus[]{OrderStatus.PAID, OrderStatus.CANCELLED}) {
            ServiceOrder order = ServiceOrder.builder()
                    .id(10L)
                    .customer(customer)
                    .status(terminal)
                    .totalAmount(new BigDecimal("200.00"))
                    .build();
            when(orderRepo.findById(10L)).thenReturn(Optional.of(order));

            PaymentRequest req = new PaymentRequest();
            req.setOrderId(10L);

            ResponseEntity<?> resp = controller.initiateCheckout(req, null);
            assertEquals(HttpStatus.BAD_REQUEST, resp.getStatusCode());
            assertEquals(terminal, order.getStatus());
        }
        verify(orderRepo, never()).save(any());
    }
}
