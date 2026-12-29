package com.pqc.core.exception;

import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;
import org.springframework.web.multipart.MultipartException;

import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;

class GlobalExceptionHandlerBadRequestTest {

    private final GlobalExceptionHandler handler = new GlobalExceptionHandler();

    @Test
    void typeMismatchReturns400WithCleanJsonMessage() {
        MockHttpServletRequest request = new MockHttpServletRequest("GET", "/api/v1/orders/abc");
        MethodArgumentTypeMismatchException ex = new MethodArgumentTypeMismatchException(
                "abc",
                Long.class,
                "id",
                null,
                new NumberFormatException("For input string: \"abc\"")
        );

        ResponseEntity<Map<String, Object>> response = handler.handleTypeMismatch(ex, request);

        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST);
        assertThat(response.getBody()).isNotNull();
        assertThat(response.getBody().get("status")).isEqualTo(400);
        assertThat(response.getBody().get("error")).isEqualTo("Bad Request");
        assertThat(response.getBody().get("message")).isEqualTo("Invalid value for id");
        assertThat(response.getBody().get("path")).isEqualTo("/api/v1/orders/abc");
    }

    @Test
    void multipartExceptionReturns400WithCleanJsonMessage() {
        MockHttpServletRequest request = new MockHttpServletRequest("POST", "/api/v1/orders/5/photos/after");
        MultipartException ex = new MultipartException("Current request is not a multipart request");

        ResponseEntity<Map<String, Object>> response = handler.handleMultipartException(ex, request);

        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST);
        assertThat(response.getBody()).isNotNull();
        assertThat(response.getBody().get("status")).isEqualTo(400);
        assertThat(response.getBody().get("error")).isEqualTo("Bad Request");
        assertThat(response.getBody().get("message")).isEqualTo("Expected a multipart/form-data request");
        assertThat(response.getBody().get("path")).isEqualTo("/api/v1/orders/5/photos/after");
    }
}
