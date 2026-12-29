package com.pqc.core.service;

import com.pqc.core.entity.Product;
import com.pqc.core.entity.Role;
import com.pqc.core.entity.Stock;
import com.pqc.core.entity.Store;
import com.pqc.core.entity.User;
import com.pqc.core.repository.ProductRepository;
import com.pqc.core.repository.StockRepository;
import com.pqc.core.repository.StoreBusinessHoursRepository;
import com.pqc.core.repository.StoreRepository;
import com.pqc.core.repository.ProductOrderRepository;
import com.pqc.core.security.CurrentUser;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

class StoreServiceConflictTest {

    @Test
    void addCatalogProductToInventoryThrows409WhenAlreadyStocked() {
        StoreRepository storeRepository = mock(StoreRepository.class);
        UserService userService = mock(UserService.class);
        StockRepository stockRepository = mock(StockRepository.class);
        ProductRepository productRepository = mock(ProductRepository.class);
        CurrentUser currentUser = mock(CurrentUser.class);
        StoreBusinessHoursRepository hoursRepository = mock(StoreBusinessHoursRepository.class);
        ProductOrderRepository productOrderRepository = mock(ProductOrderRepository.class);

        StoreService service = new StoreService(
                storeRepository,
                userService,
                stockRepository,
                productRepository,
                hoursRepository,
                productOrderRepository,
                currentUser
        );

        User manager = User.builder().id(5L).role(Role.STORE_MANAGER).build();
        Store store = Store.builder().id(1L).name("QA Store").manager(manager).build();
        Product product = new Product();
        product.setId(2L);

        when(currentUser.require()).thenReturn(manager);
        when(storeRepository.findFirstByManager_Id(5L)).thenReturn(Optional.of(store));
        when(productRepository.findById(2L)).thenReturn(Optional.of(product));
        when(stockRepository.findByStoreIdAndProductId(1L, 2L))
                .thenReturn(Optional.of(Stock.builder().id(1L).store(store).product(product).build()));

        assertThatThrownBy(() -> service.addCatalogProductToInventory(2L, 10, 3))
                .isInstanceOf(ResponseStatusException.class)
                .satisfies(ex -> {
                    ResponseStatusException rse = (ResponseStatusException) ex;
                    org.assertj.core.api.Assertions.assertThat(rse.getStatusCode())
                            .isEqualTo(HttpStatus.CONFLICT);
                });

        verify(stockRepository, never()).save(org.mockito.ArgumentMatchers.any());
    }
}
