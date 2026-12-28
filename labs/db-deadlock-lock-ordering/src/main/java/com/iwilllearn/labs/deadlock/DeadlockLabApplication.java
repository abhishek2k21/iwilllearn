package com.iwilllearn.labs.deadlock;

import org.springframework.boot.CommandLineRunner;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.context.annotation.Bean;
import org.springframework.dao.DeadlockLoserDataAccessException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RestController;

import java.sql.SQLException;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutionException;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;

@SpringBootApplication
public class DeadlockLabApplication {
    public static void main(String[] args) {
        SpringApplication.run(DeadlockLabApplication.class, args);
    }

    @Bean
    CommandLineRunner seed(JdbcTemplate jdbc) {
        return args -> {
            jdbc.execute("CREATE TABLE IF NOT EXISTS account ("
                    + "id BIGINT PRIMARY KEY, balance BIGINT NOT NULL)");
            jdbc.update("INSERT INTO account (id, balance) VALUES (1, 1000) "
                    + "ON CONFLICT (id) DO NOTHING");
            jdbc.update("INSERT INTO account (id, balance) VALUES (2, 1000) "
                    + "ON CONFLICT (id) DO NOTHING");
        };
    }
}

@RestController
class TransferController {
    private final JdbcTemplate jdbc;
    private final TransactionTemplate txTemplate;

    TransferController(JdbcTemplate jdbc, PlatformTransactionManager txManager) {
        this.jdbc = jdbc;
        this.txTemplate = new TransactionTemplate(txManager);
    }

    @GetMapping("/accounts")
    public List<Map<String, Object>> accounts() {
        return jdbc.queryForList("SELECT id, balance FROM account ORDER BY id");
    }

    /**
     * Runs two opposite transfers at the same time: 1 -> 2 and 2 -> 1,
     * 100 each. Broken lock ordering makes Postgres kill one of them as a
     * deadlock victim, so this returns {"deadlocks":1,"completed":1}.
     * After the fix both complete: {"deadlocks":0,"completed":2}.
     */
    @PostMapping("/transfer")
    public Map<String, Integer> transfer() throws Exception {
        // Reset outside the two transactions so every call starts equal.
        jdbc.update("UPDATE account SET balance = 1000 WHERE id IN (1, 2)");

        ExecutorService pool = Executors.newFixedThreadPool(2);
        CountDownLatch start = new CountDownLatch(1);
        try {
            Future<?> a = pool.submit(() -> {
                awaitStart(start);
                transferInTx(1, 2, 100);
            });
            Future<?> b = pool.submit(() -> {
                awaitStart(start);
                transferInTx(2, 1, 100);
            });
            start.countDown();

            int deadlocks = 0;
            int completed = 0;
            for (Future<?> future : List.of(a, b)) {
                try {
                    future.get();
                    completed++;
                } catch (ExecutionException e) {
                    if (isDeadlock(e.getCause())) {
                        deadlocks++;
                    } else {
                        throw e;
                    }
                }
            }
            return Map.of("deadlocks", deadlocks, "completed", completed);
        } finally {
            pool.shutdownNow();
        }
    }

    private void transferInTx(long from, long to, long amount) {
        txTemplate.executeWithoutResult(status -> {
            List<Long> ids = lockOrder(from, to);
            for (int i = 0; i < ids.size(); i++) {
                jdbc.queryForObject(
                        "SELECT balance FROM account WHERE id = ? FOR UPDATE",
                        Long.class, ids.get(i));
                if (i == 0) {
                    // Hold the first lock briefly so the other transaction
                    // grabs its first lock too. In real code this gap is
                    // business logic between the two lock acquisitions.
                    sleepHoldingLock();
                }
            }
            jdbc.update("UPDATE account SET balance = balance - ? WHERE id = ?",
                    amount, from);
            jdbc.update("UPDATE account SET balance = balance + ? WHERE id = ?",
                    amount, to);
        });
    }

    // BROKEN on purpose: locks in caller order (from, then to), so the two
    // opposite transfers lock rows in opposite order and deadlock.
    // See FIX.md.
    private List<Long> lockOrder(long first, long second) {
        List<Long> ids = new ArrayList<>(List.of(first, second));
        return ids;
    }

    private boolean isDeadlock(Throwable t) {
        while (t != null) {
            if (t instanceof DeadlockLoserDataAccessException) {
                return true;
            }
            if (t instanceof SQLException sql && "40P01".equals(sql.getSQLState())) {
                return true;
            }
            t = t.getCause();
        }
        return false;
    }

    private void awaitStart(CountDownLatch start) {
        try {
            start.await();
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            throw new IllegalStateException(e);
        }
    }

    private void sleepHoldingLock() {
        try {
            Thread.sleep(400);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            throw new IllegalStateException(e);
        }
    }
}
