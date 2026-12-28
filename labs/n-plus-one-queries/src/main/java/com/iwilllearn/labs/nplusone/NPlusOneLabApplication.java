package com.iwilllearn.labs.nplusone;

import jakarta.persistence.CascadeType;
import jakarta.persistence.Entity;
import jakarta.persistence.EntityManagerFactory;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.OneToMany;
import org.hibernate.SessionFactory;
import org.hibernate.stat.Statistics;
import org.springframework.boot.CommandLineRunner;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.context.annotation.Bean;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;

@SpringBootApplication
public class NPlusOneLabApplication {
    public static void main(String[] args) {
        SpringApplication.run(NPlusOneLabApplication.class, args);
    }

    @Bean
    CommandLineRunner seed(OrderRepo repo) {
        return args -> {
            if (repo.count() > 0) return;
            for (int i = 1; i <= 10; i++) {
                CustomerOrder order = new CustomerOrder("ORD-" + i);
                order.addItem(new OrderItem("SKU-" + i + "A"));
                order.addItem(new OrderItem("SKU-" + i + "B"));
                repo.save(order);
            }
        };
    }
}

@Entity
class CustomerOrder {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    private String code;

    @OneToMany(mappedBy = "order", cascade = CascadeType.ALL, fetch = FetchType.LAZY)
    private List<OrderItem> items = new ArrayList<>();

    protected CustomerOrder() {}
    CustomerOrder(String code) { this.code = code; }
    void addItem(OrderItem item) {
        item.setOrder(this);
        items.add(item);
    }
    public Long getId() { return id; }
    public String getCode() { return code; }
    public List<OrderItem> getItems() { return items; }
}

@Entity
class OrderItem {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    private String sku;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "order_id")
    private CustomerOrder order;

    protected OrderItem() {}
    OrderItem(String sku) { this.sku = sku; }
    void setOrder(CustomerOrder order) { this.order = order; }
    public String getSku() { return sku; }
}

interface OrderRepo extends JpaRepository<CustomerOrder, Long> {
    @Query("SELECT o FROM CustomerOrder o")
    List<CustomerOrder> findAllOrders();
}

@RestController
class OrderController {
    private final OrderRepo repo;
    private final Statistics stats;

    OrderController(OrderRepo repo, EntityManagerFactory emf) {
        this.repo = repo;
        this.stats = emf.unwrap(SessionFactory.class).getStatistics();
    }

    @GetMapping("/orders")
    @Transactional(readOnly = true)
    public Map<String, Object> listOrders() {
        stats.clear();
        List<CustomerOrder> orders = repo.findAllOrders();
        int totalItems = orders.stream().mapToInt(o -> o.getItems().size()).sum();
        long queries = stats.getPrepareStatementCount();
        return Map.of("orders", orders.size(), "items", totalItems, "sqlQueries", queries);
    }
}
