package com.iwilllearn.api.ratelimit;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.redis.RedisConnectionFailureException;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.data.redis.core.script.RedisScript;

import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/**
 * Unit test: Redis is mocked, so this verifies the Java side (arguments sent
 * to the Lua script, reply mapping, fail-open). The Lua bucket math itself
 * needs a real Redis - covered by the (Docker-gated) integration test setup.
 */
@ExtendWith(MockitoExtension.class)
class RateLimiterServiceTest {

    private static final Instant NOW = Instant.parse("2026-12-28T10:00:00Z");

    @Mock
    private StringRedisTemplate redis;

    private RateLimiterService service;

    @BeforeEach
    void setUp() {
        // capacity 60, refill 1/sec, prefix default
        RateLimitProperties properties = new RateLimitProperties(true, 60L, 1.0, null, null);
        service = new RateLimiterService(redis, properties,
                Clock.fixed(NOW, ZoneOffset.UTC));
    }

    @Test
    @SuppressWarnings({"unchecked", "rawtypes"})
    void allowedWhenBucketHasTokens() {
        when(redis.execute(any(RedisScript.class), anyList(), any(), any(), any()))
                .thenReturn(List.of(1L, 59L, 0L));

        RateLimitDecision decision = service.tryAcquire("user:abc");

        assertThat(decision.allowed()).isTrue();
        assertThat(decision.remaining()).isEqualTo(59);
        assertThat(decision.retryAfterSeconds()).isZero();
    }

    @Test
    @SuppressWarnings({"unchecked", "rawtypes"})
    void deniedWhenBucketEmptyWithRetryAfter() {
        when(redis.execute(any(RedisScript.class), anyList(), any(), any(), any()))
                .thenReturn(List.of(0L, 0L, 3L));

        RateLimitDecision decision = service.tryAcquire("ip:203.0.113.7");

        assertThat(decision.allowed()).isFalse();
        assertThat(decision.remaining()).isZero();
        assertThat(decision.retryAfterSeconds()).isEqualTo(3);
    }

    @Test
    @SuppressWarnings({"unchecked", "rawtypes"})
    void sendsNamespacedKeyCapacityRefillAndNowToScript() {
        when(redis.execute(any(RedisScript.class), anyList(), any(), any(), any()))
                .thenReturn(List.of(1L, 59L, 0L));

        service.tryAcquire("user:abc");

        ArgumentCaptor<List<String>> keys = ArgumentCaptor.forClass(List.class);
        ArgumentCaptor<Object> capacity = ArgumentCaptor.forClass(Object.class);
        ArgumentCaptor<Object> refill = ArgumentCaptor.forClass(Object.class);
        ArgumentCaptor<Object> now = ArgumentCaptor.forClass(Object.class);
        verify(redis).execute(any(RedisScript.class), keys.capture(),
                capacity.capture(), refill.capture(), now.capture());

        assertThat(keys.getValue()).containsExactly("ratelimit:user:abc");
        assertThat(capacity.getValue()).isEqualTo("60");
        assertThat(refill.getValue()).isEqualTo("1.0");
        assertThat(now.getValue()).isEqualTo(String.valueOf(NOW.toEpochMilli()));
    }

    @Test
    @SuppressWarnings({"unchecked", "rawtypes"})
    void failsOpenWhenRedisIsDown() {
        when(redis.execute(any(RedisScript.class), anyList(), any(), any(), any()))
                .thenThrow(new RedisConnectionFailureException("connection refused"));

        RateLimitDecision decision = service.tryAcquire("user:abc");

        assertThat(decision.allowed()).isTrue();
        assertThat(decision.remaining()).isEqualTo(-1); // unknown -> header omitted
    }

    @Test
    void propertiesDeriveCapacityAndRefillFromRequestsPerMinute() {
        // Matches shipped application.yml: app.rate-limit.requests-per-minute=120
        RateLimitProperties properties = new RateLimitProperties(null, null, null, 120L, null);

        assertThat(properties.enabled()).isTrue();
        assertThat(properties.capacity()).isEqualTo(120);
        assertThat(properties.refillPerSecond()).isEqualTo(2.0);
        assertThat(properties.keyPrefix()).isEqualTo("ratelimit:");
    }

    @Test
    @SuppressWarnings({"unchecked", "rawtypes"})
    void failsOpenWhenRedisReplyIsNull() {
        when(redis.execute(any(RedisScript.class), anyList(), any(), any(), any()))
                .thenReturn(null);

        RateLimitDecision decision = service.tryAcquire("user:abc");

        assertThat(decision.allowed()).isTrue();
        assertThat(decision.remaining()).isEqualTo(-1);
        assertThat(decision.retryAfterSeconds()).isZero();
    }

    @Test
    @SuppressWarnings({"unchecked", "rawtypes"})
    void failsOpenWhenRedisReplyIsTruncated() {
        // Lua contract is {allowed, remaining, retryAfter}; anything shorter
        // is a broken reply and must not turn into a denial or a crash.
        when(redis.execute(any(RedisScript.class), anyList(), any(), any(), any()))
                .thenReturn(List.of(1L, 59L));

        RateLimitDecision decision = service.tryAcquire("user:abc");

        assertThat(decision.allowed()).isTrue();
        assertThat(decision.remaining()).isEqualTo(-1);
    }
}
