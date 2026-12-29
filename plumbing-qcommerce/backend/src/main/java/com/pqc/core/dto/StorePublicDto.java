package com.pqc.core.dto;

import com.pqc.core.entity.Store;

/**
 * Public store projection returned to authenticated customers and discovery endpoints.
 * Intentionally excludes the store manager entity and all personal contact details (email, phone).
 */
public record StorePublicDto(
        Long id,
        String name,
        String address,
        Double latitude,
        Double longitude
) {
    public static StorePublicDto from(Store store) {
        return new StorePublicDto(
                store.getId(),
                store.getName(),
                store.getAddress(),
                store.getLatitude(),
                store.getLongitude()
        );
    }
}
