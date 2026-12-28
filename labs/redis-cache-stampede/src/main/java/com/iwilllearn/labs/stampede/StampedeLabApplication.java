package com.iwilllearn.labs.stampede;

import java.time.Duration;
import java.util.Map;
import java.util.concurrent.atomic.AtomicInteger;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * Lab 04: Redis cache stampede (thundering herd).
 *
 * One hot key, cache-aside, 5s TTL. When the key is missing, EVERY
 * concurrent request that misses goes to the (simulated) database.
 * There is no lock, so 30 concurrent misses = ~30 DB hits for one value.
 * See README.md / FIX.md.
 */
@SpringBootApplication
@RestController
public class StampedeLabApplication {

    private static final String KEY = "hot:product";
    private static final String LOCK = "hot:product:lock";
    private static final Duration CACHE_TTL = Duration.ofSeconds(5);

    private final StringRedisTemplate redis;
    private final AtomicInteger dbHits = new AtomicInteger();

    public StampedeLabApplication(StringRedisTemplate redis) {
        this.redis = redis;
    }

    public static void main(String[] args) {
        SpringApplication.run(StampedeLabApplication.class, args);
    }

    @GetMapping("/hot-key")
    public Map<String, Object> hotKey() throws InterruptedException {
        for (int attempt = 0; attempt < 50; attempt++) {
            String cached = redis.opsForValue().get(KEY);
            if (cached != null) {
                return Map.of("value", cached, "dbHits", dbHits.get());
            }
            // BROKEN on purpose: on a miss, every request loads from the DB.
            // No lock, no coordination — a stampede. See FIX.md.
            return loadFromDb();
        }
        return loadFromDb();
    }

    /** Simulated slow DB read: counts the hit, sleeps 300ms, fills the cache. */
    private Map<String, Object> loadFromDb() throws InterruptedException {
        int hit = dbHits.incrementAndGet();
        Thread.sleep(300);
        String value = "product-42";
        redis.opsForValue().set(KEY, value, CACHE_TTL);
        return Map.of("value", value, "dbHits", hit);
    }

    @GetMapping("/stats")
    public Map<String, Object> stats() {
        return Map.of("dbHits", dbHits.get());
    }

    @PostMapping("/reset")
    public Map<String, Object> reset() {
        redis.delete(KEY);
        redis.delete(LOCK);
        dbHits.set(0);
        return Map.of("dbHits", 0);
    }
}
