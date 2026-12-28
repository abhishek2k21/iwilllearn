package com.iwilllearn.labs.threadpool;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.context.annotation.Bean;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.Map;
import java.util.concurrent.LinkedBlockingQueue;
import java.util.concurrent.RejectedExecutionException;
import java.util.concurrent.ThreadPoolExecutor;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicLong;

@SpringBootApplication
public class ThreadPoolLabApplication {
    public static void main(String[] args) {
        SpringApplication.run(ThreadPoolLabApplication.class, args);
    }

    @Bean(destroyMethod = "shutdownNow")
    ThreadPoolExecutor taskExecutor() {
        // BROKEN on purpose: core == max == 2, but the queue is UNBOUNDED,
        // so extra tasks never trigger the rejection policy. They just pile
        // up in memory and wait. See README.md / FIX.md.
        return new ThreadPoolExecutor(
                2, 2, 0L, TimeUnit.MILLISECONDS,
                new LinkedBlockingQueue<>(),
                new ThreadPoolExecutor.CallerRunsPolicy());
    }
}

@RestController
class TaskController {
    private final ThreadPoolExecutor executor;
    private final AtomicLong rejectedTotal = new AtomicLong();

    TaskController(ThreadPoolExecutor executor) {
        this.executor = executor;
    }

    @PostMapping("/submit")
    Map<String, Long> submit(@RequestParam(defaultValue = "40") int n) {
        long accepted = 0;
        long rejected = 0;
        for (int i = 0; i < n; i++) {
            try {
                executor.execute(() -> {
                    try {
                        Thread.sleep(200);
                    } catch (InterruptedException e) {
                        Thread.currentThread().interrupt();
                    }
                });
                accepted++;
            } catch (RejectedExecutionException e) {
                // Present in both versions: with an unbounded queue this
                // never fires; with a bounded queue + AbortPolicy it is
                // the backpressure signal we count and return.
                rejected++;
                rejectedTotal.incrementAndGet();
            }
        }
        return Map.of(
                "submitted", accepted,
                "rejected", rejected,
                "queueSize", (long) executor.getQueue().size());
    }

    @GetMapping("/stats")
    Map<String, Long> stats() {
        return Map.of(
                "queueSize", (long) executor.getQueue().size(),
                "completed", executor.getCompletedTaskCount(),
                "rejected", rejectedTotal.get(),
                "active", (long) executor.getActiveCount());
    }
}
