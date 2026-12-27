package com.pqc.core.controller;

import com.pqc.core.dto.MaterialRequestDetailResponse;
import com.pqc.core.service.PlumberMaterialService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/store/orders")
@RequiredArgsConstructor
@Tag(name = "Store Order Actions", description = "Store partner reject/cancel actions with mandatory reason and stock rollback")
public class StoreOrderController {

    private final PlumberMaterialService materialService;

    public record RejectStoreOrderRequest(
            @NotBlank(message = "Rejection reason is required")
            @Size(max = 500, message = "Rejection reason must be at most 500 characters")
            String reason
    ) {}

    @PostMapping("/{id}/reject")
    @PreAuthorize("hasRole('STORE_MANAGER')")
    @Operation(summary = "Reject an incoming store order with reason, atomically release reserved stock, and restore linked ServiceOrder")
    public ResponseEntity<MaterialRequestDetailResponse> rejectOrder(
            @PathVariable Long id,
            @Valid @RequestBody RejectStoreOrderRequest request) {
        return ResponseEntity.ok(materialService.reject(id, request.reason().trim()));
    }
}
