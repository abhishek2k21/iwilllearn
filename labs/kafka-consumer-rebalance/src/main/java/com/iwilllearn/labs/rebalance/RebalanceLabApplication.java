package com.iwilllearn.labs.rebalance;

import java.util.Collection;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicInteger;

import org.apache.kafka.clients.admin.AdminClient;
import org.apache.kafka.clients.admin.NewTopic;
import org.apache.kafka.clients.consumer.Consumer;
import org.apache.kafka.clients.consumer.ConsumerRecord;
import org.apache.kafka.common.TopicPartition;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.boot.autoconfigure.kafka.ConcurrentKafkaListenerContainerFactoryConfigurer;
import org.springframework.context.annotation.Bean;
import org.springframework.kafka.annotation.KafkaListener;
import org.springframework.kafka.config.ConcurrentKafkaListenerContainerFactory;
import org.springframework.kafka.core.ConsumerFactory;
import org.springframework.kafka.core.KafkaAdmin;
import org.springframework.kafka.core.KafkaTemplate;
import org.springframework.kafka.listener.ConsumerAwareRebalanceListener;
import org.springframework.stereotype.Component;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/**
 * Lab 08: Kafka consumer rebalance loop from a too-small poll interval.
 *
 * The consumer polls up to 20 records at once (max.poll.records=20) and each
 * record takes 400ms to process, so one full batch needs 8s. But
 * max.poll.interval.ms=3000 gives the batch only 3s: the coordinator expels
 * this member, the partition is revoked and reassigned, the batch's offsets
 * never commit (ack-mode BATCH commits only after the whole batch), and the
 * same records are redelivered forever. See README.md / FIX.md.
 */
@SpringBootApplication
@RestController
public class RebalanceLabApplication {

    private static final Logger log = LoggerFactory.getLogger(RebalanceLabApplication.class);
    private static final String TOPIC = "lab-rebalance";
    private static final String GROUP = "lab-group";
    private static final long PROCESS_MS = 400;

    // Static so the nested rebalance-listener component can update them.
    private static final AtomicInteger produced = new AtomicInteger();
    private static final AtomicInteger processed = new AtomicInteger();
    private static final AtomicInteger rebalances = new AtomicInteger();
    private static final AtomicInteger assignments = new AtomicInteger();
    private static final Set<String> distinctProcessed = ConcurrentHashMap.newKeySet();

    private final KafkaTemplate<String, String> kafka;
    private final KafkaAdmin kafkaAdmin;
    private volatile AdminClient adminClient;

    public RebalanceLabApplication(KafkaTemplate<String, String> kafka, KafkaAdmin kafkaAdmin) {
        this.kafka = kafka;
        this.kafkaAdmin = kafkaAdmin;
    }

    public static void main(String[] args) {
        SpringApplication.run(RebalanceLabApplication.class, args);
    }

    /** One partition, so one consumer member owns the whole topic. */
    @Bean
    public NewTopic labTopic() {
        return new NewTopic(TOPIC, 1, (short) 1);
    }

    /**
     * Wire the rebalance counter into the listener container. The Boot
     * configurer is used so spring.kafka.listener.* (ack-mode etc.) from
     * application.yml still applies to this factory.
     */
    @Bean
    @SuppressWarnings({"rawtypes", "unchecked"})
    public ConcurrentKafkaListenerContainerFactory<String, String> kafkaListenerContainerFactory(
            ConcurrentKafkaListenerContainerFactoryConfigurer configurer,
            ConsumerFactory<String, String> consumerFactory, RebalanceCounter rebalanceCounter) {
        ConcurrentKafkaListenerContainerFactory<String, String> factory =
                new ConcurrentKafkaListenerContainerFactory<>();
        // Boot's configurer only accepts <Object, Object> factories; the
        // unchecked cast is safe because both factories are String/String.
        configurer.configure(
                (ConcurrentKafkaListenerContainerFactory<Object, Object>) (ConcurrentKafkaListenerContainerFactory<?, ?>) factory,
                (ConsumerFactory<Object, Object>) (ConsumerFactory<?, ?>) consumerFactory);
        factory.getContainerProperties().setConsumerRebalanceListener(rebalanceCounter);
        return factory;
    }

    /**
     * Counts revocations as "rebalances". The very first assignment at
     * startup is normal, not a rebalance, so assignments are counted
     * separately and only revocations feed the rebalances counter.
     */
    @Component
    static class RebalanceCounter implements ConsumerAwareRebalanceListener {

        @Override
        public void onPartitionsRevokedBeforeCommit(Consumer<?, ?> consumer,
                                                    Collection<TopicPartition> partitions) {
            int n = rebalances.incrementAndGet();
            log.warn("REBALANCE: partitions revoked {} (revocation #{})", partitions, n);
        }

        @Override
        public void onPartitionsAssigned(Consumer<?, ?> consumer,
                                         Collection<TopicPartition> partitions) {
            int n = assignments.incrementAndGet();
            log.info("Partitions assigned {} (assignment #{})", partitions, n);
        }
    }

    /** Send n messages with unique ids, e.g. POST /produce?n=20. */
    @PostMapping("/produce")
    public Map<String, Object> produce(@RequestParam(defaultValue = "20") int n) throws Exception {
        int count = Math.max(1, Math.min(n, 200));
        String runId = UUID.randomUUID().toString().substring(0, 8);
        for (int i = 0; i < count; i++) {
            String id = runId + "-" + i;
            kafka.send(TOPIC, id, id).get(10, TimeUnit.SECONDS);
            produced.incrementAndGet();
        }
        log.info("Produced {} messages (run {})", count, runId);
        return Map.of("produced", produced.get(), "runId", runId);
    }

    /**
     * Simulated slow downstream: 400ms per record. With the broken config a
     * 20-record batch needs 8s but max.poll.interval.ms allows only 3s, so
     * the member is expelled mid-batch and the batch never commits.
     */
    @KafkaListener(topics = TOPIC, groupId = GROUP)
    public void consume(ConsumerRecord<String, String> record) throws InterruptedException {
        Thread.sleep(PROCESS_MS);
        int total = processed.incrementAndGet();
        distinctProcessed.add(record.value());
        log.info("Processed {} offset={} (processed total={}, distinct={})",
                record.value(), record.offset(), total, distinctProcessed.size());
    }

    @GetMapping("/stats")
    public Map<String, Object> stats() {
        return Map.of(
                "produced", produced.get(),
                "processed", processed.get(),
                "distinctProcessed", distinctProcessed.size(),
                "rebalances", rebalances.get(),
                "assignments", assignments.get(),
                "committedOffset", committedOffset());
    }

    /**
     * Zero the counters. Note: this does NOT reset Kafka offsets — the
     * group keeps its committed position, and uncommitted records will be
     * redelivered. That is why every produce run uses unique message ids
     * and load.sh/verify.sh judge by deltas, not absolute values.
     */
    @PostMapping("/reset")
    public Map<String, Object> reset() {
        produced.set(0);
        processed.set(0);
        rebalances.set(0);
        assignments.set(0);
        distinctProcessed.clear();
        return Map.of("produced", 0, "processed", 0, "rebalances", 0);
    }

    /** Real committed offset for partition 0, or -1 if none/unknown. */
    private long committedOffset() {
        try {
            AdminClient client = adminClient;
            if (client == null) {
                client = AdminClient.create(kafkaAdmin.getConfigurationProperties());
                adminClient = client;
            }
            var offsets = client.listConsumerGroupOffsets(GROUP)
                    .partitionsToOffsetAndMetadata().get(2, TimeUnit.SECONDS);
            var metadata = offsets.get(new TopicPartition(TOPIC, 0));
            return metadata == null ? -1 : metadata.offset();
        } catch (Exception e) {
            log.debug("Committed offset lookup failed: {}", e.toString());
            return -1;
        }
    }
}
