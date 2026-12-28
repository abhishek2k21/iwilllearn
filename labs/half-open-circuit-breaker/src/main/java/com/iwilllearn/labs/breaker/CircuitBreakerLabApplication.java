package com.iwilllearn.labs.breaker;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.Map;
import java.util.concurrent.Semaphore;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.concurrent.atomic.AtomicLong;
import java.util.concurrent.atomic.AtomicReference;
import java.util.function.Supplier;

@SpringBootApplication
public class CircuitBreakerLabApplication {
    public static void main(String[] args) {
        SpringApplication.run(CircuitBreakerLabApplication.class, args);
    }
}

enum State { CLOSED, OPEN, HALF_OPEN }

class HandRolledBreaker {
    private static final int FAILURE_THRESHOLD = 2;
    private static final long OPEN_WAIT_MS = 1200;

    private final AtomicReference<State> state = new AtomicReference<>(State.CLOSED);
    private final AtomicInteger failures = new AtomicInteger(0);
    private final AtomicLong openedAt = new AtomicLong(0);
    private final Semaphore halfOpenPermit = new Semaphore(1);

    public <T> T execute(Supplier<T> action) {
        State current = state.get();
        if (current == State.OPEN) {
            if (System.currentTimeMillis() - openedAt.get() < OPEN_WAIT_MS) {
                throw new IllegalStateException("Breaker OPEN");
            }
            state.compareAndSet(State.OPEN, State.HALF_OPEN);
            current = state.get();
        }

        if (current == State.HALF_OPEN) {
            if (!halfOpenPermit.tryAcquire()) {
                throw new IllegalStateException("HALF_OPEN permit exhausted (stuck)");
            }
            try {
                T result = action.get();
                failures.set(0);
                state.set(State.CLOSED);
                return result;
            } catch (RuntimeException ex) {
                openedAt.set(System.currentTimeMillis());
                throw ex;
            }
        }

        try {
            T result = action.get();
            failures.set(0);
            return result;
        } catch (RuntimeException ex) {
            if (failures.incrementAndGet() >= FAILURE_THRESHOLD) {
                openedAt.set(System.currentTimeMillis());
                state.set(State.OPEN);
            }
            throw ex;
        }
    }

    public State getState() { return state.get(); }
    public int availablePermits() { return halfOpenPermit.availablePermits(); }

    public void reset() {
        state.set(State.CLOSED);
        failures.set(0);
        openedAt.set(0);
        halfOpenPermit.drainPermits();
        halfOpenPermit.release();
    }
}

@RestController
class BreakerController {
    private final HandRolledBreaker breaker = new HandRolledBreaker();

    @GetMapping("/call")
    public ResponseEntity<Map<String, Object>> call(@RequestParam(defaultValue = "ok") String mode) {
        try {
            String res = breaker.execute(() -> {
                if ("fail".equalsIgnoreCase(mode)) {
                    throw new RuntimeException("Downstream 500");
                }
                return "downstream-ok";
            });
            return ResponseEntity.ok(Map.of(
                    "result", res,
                    "state", breaker.getState().name(),
                    "permits", breaker.availablePermits()));
        } catch (IllegalStateException ex) {
            return ResponseEntity.status(HttpStatus.SERVICE_UNAVAILABLE).body(Map.of(
                    "error", ex.getMessage(),
                    "state", breaker.getState().name(),
                    "permits", breaker.availablePermits()));
        } catch (RuntimeException ex) {
            return ResponseEntity.status(HttpStatus.BAD_GATEWAY).body(Map.of(
                    "error", ex.getMessage(),
                    "state", breaker.getState().name(),
                    "permits", breaker.availablePermits()));
        }
    }

    @GetMapping("/status")
    public Map<String, Object> status() {
        return Map.of("state", breaker.getState().name(), "permits", breaker.availablePermits());
    }

    @PostMapping("/reset")
    public Map<String, Object> reset() {
        breaker.reset();
        return status();
    }
}
