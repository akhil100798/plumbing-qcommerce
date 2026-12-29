package com.pqc.core.dto;

import com.pqc.core.entity.Product;
import com.pqc.core.entity.Stock;

import java.math.BigDecimal;

/**
 * Public-safe store inventory projection.
 * Uses StorePublicDto so manager personal details (email, phone, manager object)
 * are never serialized to customers or inventory endpoints.
 */
public record StockPublicDto(
        Long id,
        StorePublicDto store,
        ProductSummaryDto product,
        Integer availableQuantity,
        Integer reservedQuantity,
        Integer lowStockThreshold
) {
    public record ProductSummaryDto(
            Long id,
            String sku,
            String name,
            String description,
            BigDecimal price,
            String imageUrl,
            Long categoryId,
            String categoryName
    ) {
        public static ProductSummaryDto from(Product product) {
            if (product == null) {
                return null;
            }
            Long categoryId = product.getCategory() != null ? product.getCategory().getId() : null;
            String categoryName = product.getCategory() != null ? product.getCategory().getName() : null;
            return new ProductSummaryDto(
                    product.getId(),
                    product.getSku(),
                    product.getName(),
                    product.getDescription(),
                    product.getPrice(),
                    product.getImageUrl(),
                    categoryId,
                    categoryName
            );
        }
    }

    public static StockPublicDto from(Stock stock) {
        return new StockPublicDto(
                stock.getId(),
                stock.getStore() != null ? StorePublicDto.from(stock.getStore()) : null,
                ProductSummaryDto.from(stock.getProduct()),
                stock.getAvailableQuantity(),
                stock.getReservedQuantity(),
                stock.getLowStockThreshold()
        );
    }
}
