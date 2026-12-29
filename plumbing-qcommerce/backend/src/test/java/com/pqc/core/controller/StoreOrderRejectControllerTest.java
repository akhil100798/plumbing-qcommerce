package com.pqc.core.controller;

import com.pqc.core.dto.MaterialRequestDetailResponse;
import com.pqc.core.service.PlumberMaterialService;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class StoreOrderRejectControllerTest {

    @Test
    void rejectOrder_delegatesTrimmedReasonToMaterialService() {
        PlumberMaterialService materialService = mock(PlumberMaterialService.class);
        MaterialRequestDetailResponse expected = mock(MaterialRequestDetailResponse.class);
        when(materialService.reject(42L, "Item out of stock")).thenReturn(expected);

        StoreOrderController controller = new StoreOrderController(materialService);
        ResponseEntity<MaterialRequestDetailResponse> resp =
                controller.rejectOrder(42L, new StoreOrderController.RejectStoreOrderRequest("  Item out of stock  "));

        assertEquals(HttpStatus.OK, resp.getStatusCode());
        assertSame(expected, resp.getBody());
        verify(materialService).reject(42L, "Item out of stock");
    }
}
