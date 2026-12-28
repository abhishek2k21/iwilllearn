package com.iwilllearn.api;

import org.junit.jupiter.api.Disabled;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.testcontainers.containers.GenericContainer;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;
import org.testcontainers.utility.DockerImageName;

/**
 * Base class for full-stack integration tests against real PostgreSQL +
 * Redis in Docker (Testcontainers). Flyway migrations run against the
 * container, so schema/entity drift fails here, not in prod.
 *
 * <p><b>Disabled on purpose:</b> the dev VM has no Docker, so these tests
 * cannot run there. Remove {@code @Disabled} (or run with
 * {@code -Dtest=... -Djunit.jupiter.conditions.deactivate=...}) on a machine
 * or CI runner with Docker. Subclasses inherit the containers; with
 * {@code @Testcontainers} + static containers they start once per class.
 *
 * <p>Redis uses a plain GenericContainer because the pom has no
 * testcontainers-redis module; that is enough for the rate limiter.
 */
@Disabled("Needs Docker (Testcontainers); not available on the dev VM. Enable in CI.")
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@ActiveProfiles("test")
@Testcontainers
public abstract class AbstractIntegrationTest {

    @Container
    static final PostgreSQLContainer<?> POSTGRES =
            new PostgreSQLContainer<>(DockerImageName.parse("postgres:16-alpine"))
                    .withDatabaseName("iwilllearn_test")
                    .withUsername("iwilllearn")
                    .withPassword("iwilllearn");

    @Container
    @SuppressWarnings("resource")
    static final GenericContainer<?> REDIS =
            new GenericContainer<>(DockerImageName.parse("redis:7-alpine"))
                    .withExposedPorts(6379);

    @DynamicPropertySource
    static void containerProperties(DynamicPropertyRegistry registry) {
        registry.add("spring.datasource.url", POSTGRES::getJdbcUrl);
        registry.add("spring.datasource.username", POSTGRES::getUsername);
        registry.add("spring.datasource.password", POSTGRES::getPassword);
        registry.add("spring.data.redis.host", REDIS::getHost);
        registry.add("spring.data.redis.port", () -> REDIS.getMappedPort(6379));
    }
}
