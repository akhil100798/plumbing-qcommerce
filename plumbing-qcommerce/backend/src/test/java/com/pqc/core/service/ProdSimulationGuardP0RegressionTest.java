package com.pqc.core.service;

import com.pqc.core.controller.PaymentController;
import com.pqc.core.entity.OrderStatus;
import com.pqc.core.entity.PaymentOperation;
import com.pqc.core.entity.PaymentOperationStatus;
import com.pqc.core.entity.ServiceOrder;
import com.pqc.core.repository.ServiceOrderRepository;
import com.pqc.core.security.CurrentUser;
import com.pqc.core.service.notification.TwilioSmsSender;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.mock.env.MockEnvironment;

import java.math.BigDecimal;
import java.util.Map;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class ProdSimulationGuardP0RegressionTest {

    @Test
    void razorpay_throwsInProdWhenCredentialsMissing() {
        MockEnvironment env = new MockEnvironment();
        env.setActiveProfiles("prod");
        RazorpayPaymentGatewayAdapter adapter = new RazorpayPaymentGatewayAdapter("", "", "");
        adapter.setEnvironment(env);

        IllegalStateException ex = assertThrows(IllegalStateException.class,
                () -> adapter.createCheckoutOrder(1L, new BigDecimal("250.00"), "INR"));
        assertTrue(ex.getMessage().contains("production"));
    }

    @Test
    void twilio_throwsInProdWhenCredentialsMissing() {
        MockEnvironment env = new MockEnvironment();
        env.setActiveProfiles("prod");
        TwilioSmsSender sender = new TwilioSmsSender(null, "", "", "");
        sender.setEnvironment(env);

        IllegalStateException ex = assertThrows(IllegalStateException.class,
                () -> sender.sendOtp("+919876543210", "123456"));
        assertTrue(ex.getMessage().contains("production"));
    }

    @Test
    void paymentWebhook_returns503InsteadOfNpe_whenFinalizationServiceIsNull() {
        PaymentService paymentService = mock(PaymentService.class);
        PaymentOperationService opService = mock(PaymentOperationService.class);
        ServiceOrderRepository orderRepo = mock(ServiceOrderRepository.class);
        CurrentUser currentUser = mock(CurrentUser.class);
        LaunchPolicyService launchPolicy = mock(LaunchPolicyService.class);
        PaymentGatewayAdapter gateway = mock(PaymentGatewayAdapter.class);
        RazorpayPaymentGatewayAdapter rzp = mock(RazorpayPaymentGatewayAdapter.class);

        when(rzp.verifyWebhookSignature(anyString(), anyString())).thenReturn(true);
        ServiceOrder order = ServiceOrder.builder().id(99L).status(OrderStatus.COMPLETED)
                .totalAmount(new BigDecimal("199.00")).build();
        when(orderRepo.findById(99L)).thenReturn(Optional.of(order));
        when(launchPolicy.authoritativeCurrency()).thenReturn("INR");
        PaymentOperation op = PaymentOperation.builder().id(5L).status(PaymentOperationStatus.INITIATED).build();
        when(opService.getOrCreate(99L, new BigDecimal("199.00"), "INR")).thenReturn(op);
        when(opService.claimCapture(op)).thenReturn(new PaymentOperationService.CaptureClaim(op, true));

        PaymentController controller = new PaymentController(
                paymentService, opService, null, orderRepo, currentUser, launchPolicy, gateway, rzp, null);

        String payload = "{\"event\":\"payment.captured\",\"payload\":{\"payment\":{\"entity\":{\"id\":\"pay_1\",\"notes\":{\"order_id\":\"99\"}}}}}";
        ResponseEntity<Map<String, Object>> resp = controller.handleWebhook("sig_ok", payload);

        assertEquals(HttpStatus.SERVICE_UNAVAILABLE, resp.getStatusCode());
    }
}
