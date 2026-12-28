package com.iwilllearn.labs.hikari;

import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.Map;

@SpringBootApplication
public class HikariLabApplication {
    public static void main(String[] args) {
        SpringApplication.run(HikariLabApplication.class, args);
    }
}

@Entity
class CheckoutRecord {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    private String item;

    protected CheckoutRecord() {}
    CheckoutRecord(String item) { this.item = item; }
    public Long getId() { return id; }
    public String getItem() { return item; }
}

interface CheckoutRepo extends JpaRepository<CheckoutRecord, Long> {}

@RestController
class CheckoutController {
    private final CheckoutRepo repo;

    CheckoutController(CheckoutRepo repo) {
        this.repo = repo;
    }

    // Holds a DB connection across an external sleep because @Transactional wraps the whole method.
    @GetMapping("/checkout")
    @Transactional
    public Map<String, Object> checkout(@RequestParam(defaultValue = "2000") long delayMs)
            throws InterruptedException {
        Thread.sleep(delayMs);
        CheckoutRecord saved = repo.save(new CheckoutRecord("order-item"));
        return Map.of("status", "ok", "id", saved.getId());
    }

    @GetMapping("/ping")
    @Transactional(readOnly = true)
    public Map<String, Object> ping() {
        return Map.of("status", "ok", "count", repo.count());
    }
}
