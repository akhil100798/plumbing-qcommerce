package com.pqc.core.controller;

import com.pqc.core.exception.GlobalExceptionHandler;
import com.pqc.core.service.CodLedgerService;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.mock.http.MockHttpInputMessage;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.web.HttpMediaTypeNotSupportedException;
import org.springframework.web.server.ResponseStatusException;

import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

class GlobalExceptionHandlerAndRemitTest {

    @Test
    void remitWithNullBodyPropagates409And404() {
        CodLedgerService service = mock(CodLedgerService.class);
        when(service.remitLedgerEntry(1L, null))
                .thenThrow(new ResponseStatusException(HttpStatus.CONFLICT, "COD ledger entry is already remitted"));
        when(service.remitLedgerEntry(9999L, null))
                .thenThrow(new ResponseStatusException(HttpStatus.NOT_FOUND, "COD ledger entry not found"));

        CodLedgerController controller = new CodLedgerController(service);

        ResponseStatusException conflict = assertThrows(
                ResponseStatusException.class,
                () -> controller.remitCodLedgerEntry(1L, null));
        assertEquals(HttpStatus.CONFLICT, conflict.getStatusCode());

        ResponseStatusException notFound = assertThrows(
                ResponseStatusException.class,
                () -> controller.remitCodLedgerEntry(9999L, null));
        assertEquals(HttpStatus.NOT_FOUND, notFound.getStatusCode());
    }

    @Test
    void malformedJsonReturns400Not500() {
        GlobalExceptionHandler handler = new GlobalExceptionHandler();
        MockHttpServletRequest req = new MockHttpServletRequest("POST", "/api/v1/admin/finance/cod-ledger/1/remit");
        HttpMessageNotReadableException ex = new HttpMessageNotReadableException(
                "JSON parse error",
                new MockHttpInputMessage("{bad".getBytes(StandardCharsets.UTF_8)));

        ResponseEntity<Map<String, Object>> resp = handler.handleNotReadable(ex, req);
        assertEquals(HttpStatus.BAD_REQUEST, resp.getStatusCode());
        assertEquals(400, resp.getBody().get("status"));
        assertEquals("Malformed or unreadable request body", resp.getBody().get("message"));
    }

    @Test
    void unsupportedMediaTypeReturns415Not500() {
        GlobalExceptionHandler handler = new GlobalExceptionHandler();
        MockHttpServletRequest req = new MockHttpServletRequest("POST", "/api/v1/admin/finance/cod-ledger/1/remit");
        HttpMediaTypeNotSupportedException ex = new HttpMediaTypeNotSupportedException(
                MediaType.APPLICATION_FORM_URLENCODED, List.of(MediaType.APPLICATION_JSON));

        ResponseEntity<Map<String, Object>> resp = handler.handleUnsupportedMediaType(ex, req);
        assertEquals(HttpStatus.UNSUPPORTED_MEDIA_TYPE, resp.getStatusCode());
        assertEquals(415, resp.getBody().get("status"));
    }
}
