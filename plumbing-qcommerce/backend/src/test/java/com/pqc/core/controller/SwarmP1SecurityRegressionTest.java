package com.pqc.core.controller;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.pqc.core.dto.StorePublicDto;
import com.pqc.core.entity.Role;
import com.pqc.core.entity.Store;
import com.pqc.core.entity.User;
import com.pqc.core.exception.GlobalExceptionHandler;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.HttpRequestMethodNotSupportedException;
import org.springframework.web.servlet.resource.NoResourceFoundException;

import java.lang.reflect.Method;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.*;

class SwarmP1SecurityRegressionTest {

    private final ObjectMapper objectMapper = new ObjectMapper();

    @Test
    void storePublicDtoExcludesManagerEmailAndPhone() throws Exception {
        User manager = User.builder()
                .id(5L)
                .fullName("QA Store Manager")
                .email("secret.manager@fixkart.test")
                .phone("9899001104")
                .role(Role.STORE_MANAGER)
                .build();

        Store store = Store.builder()
                .id(1L)
                .name("QA Hardware Store")
                .address("100 Feet Road, Madhapur")
                .latitude(17.4483)
                .longitude(78.3915)
                .manager(manager)
                .build();

        StorePublicDto dto = StorePublicDto.from(store);
        String json = objectMapper.writeValueAsString(dto);
        JsonNode node = objectMapper.readTree(json);

        assertEquals(1L, node.get("id").asLong());
        assertEquals("QA Hardware Store", node.get("name").asText());
        assertEquals("100 Feet Road, Madhapur", node.get("address").asText());
        assertEquals(17.4483, node.get("latitude").asDouble());
        assertEquals(78.3915, node.get("longitude").asDouble());

        assertFalse(node.has("manager"), "manager object must not be exposed publicly");
        assertFalse(node.has("email"), "manager email must not be exposed publicly");
        assertFalse(node.has("phone"), "manager phone must not be exposed publicly");
        assertFalse(json.contains("secret.manager@fixkart.test"));
        assertFalse(json.contains("9899001104"));
    }

    @Test
    void adminRbacMeExcludesStoreManager() throws Exception {
        Method method = AdminRbacController.class.getMethod("getCurrentAdminAccess");
        PreAuthorize preAuthorize = method.getAnnotation(PreAuthorize.class);
        assertNotNull(preAuthorize, "getCurrentAdminAccess must declare @PreAuthorize");
        assertFalse(preAuthorize.value().contains("STORE_MANAGER"),
                "STORE_MANAGER must not be permitted to access /api/v1/admin/rbac/me");
        assertTrue(preAuthorize.value().contains("ADMIN"));
        assertTrue(preAuthorize.value().contains("SUPER_ADMIN"));
    }

    @Test
    void globalExceptionHandlerMaps404And405Properly() {
        GlobalExceptionHandler handler = new GlobalExceptionHandler();
        MockHttpServletRequest request = new MockHttpServletRequest("POST", "/api/v1/orders/2/cancel");

        NoResourceFoundException notFoundEx = new NoResourceFoundException(HttpMethod.GET, "/api/v1/store/unknown", "/api/v1/store/unknown");
        ResponseEntity<Map<String, Object>> notFoundResp = handler.handleNotFound(notFoundEx, request);
        assertEquals(HttpStatus.NOT_FOUND, notFoundResp.getStatusCode());
        assertEquals(404, notFoundResp.getBody().get("status"));

        HttpRequestMethodNotSupportedException methodEx = new HttpRequestMethodNotSupportedException("POST");
        ResponseEntity<Map<String, Object>> methodResp = handler.handleMethodNotAllowed(methodEx, request);
        assertEquals(HttpStatus.METHOD_NOT_ALLOWED, methodResp.getStatusCode());
        assertEquals(405, methodResp.getBody().get("status"));
    }
}
