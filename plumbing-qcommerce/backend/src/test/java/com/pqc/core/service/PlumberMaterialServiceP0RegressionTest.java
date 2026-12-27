package com.pqc.core.service;

import com.pqc.core.entity.*;
import com.pqc.core.repository.*;
import com.pqc.core.security.CurrentUser;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.util.List;
import java.util.Map;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class PlumberMaterialServiceP0RegressionTest {

    @Mock private ServiceOrderRepository jobs;
    @Mock private ProductOrderRepository requests;
    @Mock private ProductRepository products;
    @Mock private StoreRepository stores;
    @Mock private StockRepository stocks;
    @Mock private InventoryReservationRepository reservations;
    @Mock private ProductOrderStatusHistoryRepository historyRepo;
    @Mock private ServiceOrderStatusHistoryRepository serviceOrderHistoryRepo;
    @Mock private CurrentUser currentUser;
    @Mock private LaunchPolicyService launchPolicyService;
    @Mock private Phase2AuthorizationService phase2AuthorizationService;
    @Mock private ObjectProvider<OutboxEventRepository> outboxRepositoryProvider;

    private PlumberMaterialService service;

    @BeforeEach
    void setUp() {
        service = new PlumberMaterialService(
                jobs, requests, products, stores, stocks, reservations,
                historyRepo, serviceOrderHistoryRepo, currentUser,
                launchPolicyService, phase2AuthorizationService, outboxRepositoryProvider
        );
    }

    private User user(Long id, Role role) {
        return User.builder().id(id).role(role).email("u" + id + "@test.com").build();
    }

    private Store store(Long id, User manager) {
        return Store.builder().id(id).name("Store " + id).manager(manager).build();
    }

    private Product product(Long id, String name) {
        return Product.builder().id(id).name(name).build();
    }

    @Test
    void approve_recomputesTotalAmount_andRejectsInsufficientStock() {
        User manager = user(10L, Role.STORE_MANAGER);
        Store store = store(1L, manager);
        ServiceOrder job = ServiceOrder.builder().id(60L).status(OrderStatus.WAITING_FOR_STORE).build();
        Product p1 = product(101L, "Pipe");
        ProductOrderItem item = ProductOrderItem.builder()
                .id(1L).product(p1).quantity(4).price(new BigDecimal("100.00")).unitPriceSnapshot(new BigDecimal("100.00")).reservedQuantity(0).build();
        ProductOrder req = ProductOrder.builder()
                .id(50L).store(store).serviceOrder(job).status(ProductOrderStatus.STORE_REVIEWING)
                .items(List.of(item)).totalAmount(new BigDecimal("400.00")).build();

        when(currentUser.require()).thenReturn(manager);
        when(requests.findById(50L)).thenReturn(Optional.of(req));
        when(jobs.findByIdForUpdate(60L)).thenReturn(Optional.of(job));
        when(requests.findByIdForUpdate(50L)).thenReturn(Optional.of(req));
        when(stocks.findForUpdateByStoreIdAndProductId(1L, 101L))
                .thenReturn(Optional.of(Stock.builder().id(1L).store(store).product(p1).availableQuantity(2).build()));

        // Asking to approve 4 when only 2 available -> 409 CONFLICT
        ResponseStatusException ex = assertThrows(ResponseStatusException.class,
                () -> service.approve(50L, Map.of(101L, 4)));
        assertEquals(HttpStatus.CONFLICT, ex.getStatusCode());

        // Approving 2 -> PARTIALLY_AVAILABLE and totalAmount recomputed to 200.00
        when(requests.save(any(ProductOrder.class))).thenAnswer(inv -> inv.getArgument(0));
        service.approve(50L, Map.of(101L, 2));
        assertEquals(ProductOrderStatus.PARTIALLY_AVAILABLE, req.getStatus());
        assertEquals(0, new BigDecimal("200.00").compareTo(req.getTotalAmount()));
        assertEquals(2, item.getReservedQuantity());
    }

    @Test
    void reject_restoresServiceOrderToInProgress() {
        User manager = user(10L, Role.STORE_MANAGER);
        Store store = store(1L, manager);
        ServiceOrder job = ServiceOrder.builder().id(77L).status(OrderStatus.WAITING_FOR_STORE).build();
        ProductOrder req = ProductOrder.builder()
                .id(51L).store(store).serviceOrder(job).status(ProductOrderStatus.STORE_REVIEWING)
                .items(List.of()).build();

        when(currentUser.require()).thenReturn(manager);
        when(requests.findById(51L)).thenReturn(Optional.of(req));
        when(jobs.findByIdForUpdate(77L)).thenReturn(Optional.of(job));
        when(requests.findByIdForUpdate(51L)).thenReturn(Optional.of(req));
        when(requests.save(any(ProductOrder.class))).thenAnswer(inv -> inv.getArgument(0));

        service.reject(51L, "Out of stock");

        assertEquals(ProductOrderStatus.REJECTED, req.getStatus());
        assertEquals(OrderStatus.IN_PROGRESS, job.getStatus());
        verify(jobs).save(job);
    }

    @Test
    void adminCancel_restoresServiceOrderToInProgress() {
        User admin = user(1L, Role.OPERATIONS_ADMIN);
        Store store = store(1L, null);
        ServiceOrder job = ServiceOrder.builder().id(88L).status(OrderStatus.WAITING_FOR_STORE).build();
        ProductOrder req = ProductOrder.builder()
                .id(52L).store(store).serviceOrder(job).status(ProductOrderStatus.STORE_REVIEWING)
                .items(List.of()).build();

        when(currentUser.require()).thenReturn(admin);
        when(requests.findById(52L)).thenReturn(Optional.of(req));
        when(jobs.findByIdForUpdate(88L)).thenReturn(Optional.of(job));
        when(requests.findByIdForUpdate(52L)).thenReturn(Optional.of(req));
        when(requests.save(any(ProductOrder.class))).thenAnswer(inv -> inv.getArgument(0));

        service.adminCancel(52L, "Duplicate request");

        assertEquals(ProductOrderStatus.CANCELLED, req.getStatus());
        assertEquals(OrderStatus.IN_PROGRESS, job.getStatus());
        verify(jobs).save(job);
    }

    @Test
    void adminReassignStore_doesNotOverReserveZeroReservedPartialItem() {
        User admin = user(1L, Role.OPERATIONS_ADMIN);
        Store oldStore = store(1L, null);
        Store newStore = store(2L, null);
        ServiceOrder job = ServiceOrder.builder().id(99L).status(OrderStatus.WAITING_FOR_STORE).build();
        Product p1 = product(101L, "Elbow");
        Product p2 = product(102L, "Valve");
        ProductOrderItem item1 = ProductOrderItem.builder().id(1L).product(p1).quantity(3).reservedQuantity(0).build();
        ProductOrderItem item2 = ProductOrderItem.builder().id(2L).product(p2).quantity(2).reservedQuantity(2).build();
        ProductOrder req = ProductOrder.builder()
                .id(53L).store(oldStore).serviceOrder(job).status(ProductOrderStatus.RESERVED)
                .items(List.of(item1, item2)).build();

        Stock newStock1 = Stock.builder().id(11L).store(newStore).product(p1).availableQuantity(10).reservedQuantity(0).build();
        Stock newStock2 = Stock.builder().id(12L).store(newStore).product(p2).availableQuantity(10).reservedQuantity(0).build();

        when(currentUser.require()).thenReturn(admin);
        when(requests.findById(53L)).thenReturn(Optional.of(req));
        when(jobs.findByIdForUpdate(99L)).thenReturn(Optional.of(job));
        when(requests.findByIdForUpdate(53L)).thenReturn(Optional.of(req));
        when(stores.findById(2L)).thenReturn(Optional.of(newStore));
        when(launchPolicyService.requiredOwnedStoreId()).thenReturn(2L);
        when(reservations.findByOrderId(53L)).thenReturn(List.of());
        when(reservations.findByOrderIdForUpdate(53L)).thenReturn(List.of());
        when(stocks.findForUpdateByStoreIdAndProductId(2L, 101L)).thenReturn(Optional.of(newStock1));
        when(stocks.findForUpdateByStoreIdAndProductId(2L, 102L)).thenReturn(Optional.of(newStock2));
        when(requests.save(any(ProductOrder.class))).thenAnswer(inv -> inv.getArgument(0));

        service.adminReassignStore(53L, 2L);

        assertEquals(10, newStock1.getAvailableQuantity());
        assertEquals(0, newStock1.getReservedQuantity());
        assertEquals(8, newStock2.getAvailableQuantity());
        assertEquals(2, newStock2.getReservedQuantity());
    }
}
