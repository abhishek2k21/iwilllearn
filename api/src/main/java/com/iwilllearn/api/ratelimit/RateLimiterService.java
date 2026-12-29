package com.iwilllearn.api.ratelimit;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.data.redis.core.script.DefaultRedisScript;
import org.springframework.data.redis.core.script.RedisScript;
import org.springframework.stereotype.Service;

import java.time.Clock;
import java.util.List;

/**
 * Hand-rolled Redis token bucket (no Bucket4j).
 *
 * <p>One Lua script does refill + consume atomically on the Redis server, so
 * concurrent requests from many app instances cannot over-draw the bucket -
 * there is no read-modify-write race in Java. Bucket state is a hash
 * {@code {tokens, ts}} at {@code ratelimit:<key>}, expiring once it would
 * have refilled to full anyway.
 *
 * <p><b>Fail-open trade-off:</b> if Redis is unreachable the request is
 * allowed and a warning is logged. Availability of the learning API beats
 * strict limiting during a Redis outage; the cost is an abuse window while
 * Redis is down. Alert on the warning log / Redis health so that window
 * stays short. (For auth endpoints, consider fail-closed later.)
 */
@Service
public class RateLimiterService {

    private static final Logger log = LoggerFactory.getLogger(RateLimiterService.class);

    // KEYS[1] = bucket key
    // ARGV[1] = capacity, ARGV[2] = refill tokens/sec, ARGV[3] = now (epoch millis)
    // Returns {allowed 0/1, remaining tokens (floor), retry-after seconds}
    static final String TOKEN_BUCKET_LUA = """
            local capacity = tonumber(ARGV[1])
            local refill = tonumber(ARGV[2])
            local now = tonumber(ARGV[3])
            local bucket = redis.call('HMGET', KEYS[1], 'tokens', 'ts')
            local tokens = tonumber(bucket[1])
            local ts = tonumber(bucket[2])
            if tokens == nil then
              tokens = capacity
              ts = now
            end
            local elapsed = math.max(0, now - ts) / 1000.0
            tokens = math.min(capacity, tokens + elapsed * refill)
            local allowed = 0
            local retry = 0
            if tokens >= 1 then
              tokens = tokens - 1
              allowed = 1
            else
              retry = math.ceil((1 - tokens) / refill)
            end
            redis.call('HMSET', KEYS[1], 'tokens', tokens, 'ts', now)
            redis.call('PEXPIRE', KEYS[1], math.ceil(capacity / refill * 1000) + 1000)
            return {allowed, math.floor(tokens), retry}
            """;

    @SuppressWarnings({"unchecked", "rawtypes"})
    private static final RedisScript<List<Long>> SCRIPT =
            new DefaultRedisScript(TOKEN_BUCKET_LUA, List.class);

    private final StringRedisTemplate redis;
    private final RateLimitProperties properties;
    private final Clock clock;

    @Autowired
    public RateLimiterService(StringRedisTemplate redis, RateLimitProperties properties) {
        this(redis, properties, Clock.systemUTC());
    }

    RateLimiterService(StringRedisTemplate redis, RateLimitProperties properties, Clock clock) {
        this.redis = redis;
        this.properties = properties;
        this.clock = clock;
    }

    /** Consume one token for {@code key} (already namespaced by caller intent, e.g. "user:<uuid>"). */
    public RateLimitDecision tryAcquire(String key) {
        return tryAcquire(key, properties.capacity(), properties.refillPerSecond());
    }

    /** Consume one token with an explicit bucket capacity and refill rate (e.g. stricter per-IP runner limit). */
    public RateLimitDecision tryAcquire(String key, long capacity, double refillPerSecond) {
        try {
            List<Long> result = redis.execute(SCRIPT,
                    List.of(properties.keyPrefix() + key),
                    String.valueOf(capacity),
                    String.valueOf(refillPerSecond),
                    String.valueOf(clock.millis()));
            if (result == null || result.size() < 3) {
                log.warn("Rate limiter got unexpected Redis reply for key {}; failing open", key);
                return RateLimitDecision.failOpen();
            }
            return new RateLimitDecision(result.get(0) == 1L, result.get(1), result.get(2));
        } catch (RuntimeException ex) {
            // Fail open: see class javadoc for the trade-off.
            log.warn("Rate limiter Redis error for key {}; failing open: {}", key, ex.getMessage());
            return RateLimitDecision.failOpen();
        }
    }

    public long capacity() {
        return properties.capacity();
    }
}
