package com.pqc.core.dto;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.pqc.core.entity.Category;
import com.pqc.core.entity.Product;
import com.pqc.core.entity.Role;
import com.pqc.core.entity.Stock;
import com.pqc.core.entity.Store;
import com.pqc.core.entity.User;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;

import static org.assertj.core.api.Assertions.assertThat;

class StockPublicDtoTest {

    private final ObjectMapper objectMapper = new ObjectMapper();

    @Test
    void serializedJsonExcludesManagerEmailAndPhonePii() throws Exception {
        User manager = User.builder()
                .id(5L)
                .email("secret-manager@fixkart.test")
                .phone("9876543210")
                .fullName("Secret Manager")
                .role(Role.STORE_MANAGER)
                .build();

        Store store = Store.builder()
                .id(1L)
                .name("FixKart Hardware Store")
                .address("100 Feet Road, Madhapur")
                .latitude(17.4483)
                .longitude(78.3915)
                .manager(manager)
                .build();

        Category category = new Category();
        category.setId(2L);
        category.setName("Fittings");

        Product product = new Product();
        product.setId(2L);
        product.setSku("CPVC-ELB90-1IN");
        product.setName("CPVC 90° Elbow 1 Inch");
        product.setDescription("Elbow fitting");
        product.setPrice(new BigDecimal("42.00"));
        product.setCategory(category);

        Stock stock = Stock.builder()
                .id(1L)
                .store(store)
                .product(product)
                .availableQuantity(10)
                .reservedQuantity(0)
                .lowStockThreshold(3)
                .build();

        String json = objectMapper.writeValueAsString(StockPublicDto.from(stock));

        assertThat(json).contains("FixKart Hardware Store");
        assertThat(json).contains("CPVC-ELB90-1IN");
        assertThat(json).contains("\"availableQuantity\":10");
        assertThat(json).doesNotContain("\"manager\"");
        assertThat(json).doesNotContain("\"email\"");
        assertThat(json).doesNotContain("\"phone\"");
        assertThat(json).doesNotContain("secret-manager@fixkart.test");
        assertThat(json).doesNotContain("9876543210");
    }
}
