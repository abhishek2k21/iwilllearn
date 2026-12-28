---
title: "RabbitMQ"
slug: rabbitmq
section: nosql-kafka
description: "A direct exchange routes the billing key to a queue. The message stays unacknowledged until basicAck."
tags: ["rabbitmq", "amqp", "ack"]
code: none
template: concept
interview:
  prompt: "Orders must route billing.fee to billing, copy every event to audit, and a poison message keeps crashing the consumer. In 90 seconds: exchanges, acks, and dead-letter handling?"
  junior: "I will use one queue and let consumers filter messages themselves. Auto-ack is simpler, and if a message crashes the consumer, RabbitMQ will discard it after restart."
  senior: "Routing belongs in the exchange: direct needs exact key match, fanout copies to every bound queue for audit, and topic patterns like billing.* match billing.fee but not tax.fee. I consume with autoAck false and basicAck the delivery tag only after processing, so a crash before ack redelivers instead of losing the order; basicAck with multiple true would ack everything up to that tag, a subtle loss. Poison messages get nack without requeue into a dead-letter exchange after a redelivery cap, and quorum queues replace classic mirrored queues for replicated durability."
---

## Why it matters

Kafka keeps messages on a log so another consumer group can replay them later. By contrast, a billing message like `fee` belongs in a queue where one worker processes it and acknowledges delivery afterward—if the worker crashes before calling `basicAck`, the broker can redeliver the message to someone else. Interviewers ask you to separate exchanges, bindings, and acknowledgments, and in production a `direct` exchange routes the `billing` key to a queue while `basicAck` confirms completion.

Where you'll see this in a real job: task queues for emails, invoices, and image jobs, where each job should run once and failed jobs need a dead-letter queue.

## Definition

Think of a post office sorting desk. You do not put a letter straight into a worker's tray; the desk reads the address label and drops the letter into the matching tray. The exchange is that desk, the routing key is the label, and the queue is the tray.

RabbitMQ is a message broker where producers publish to an *exchange*, *bindings* route messages by routing key into *queues*, and consumers read via `basicConsume`. When `autoAck` is `false`, a delivered message stays unacknowledged until the consumer calls `basicAck`.

For example, if a `direct` exchange `desk` has a queue `billing.q` bound with the routing key `billing`, publishing `fee` with that key routes it into `billing.q`, and `basicAck(deliveryTag, false)` acknowledges that single delivery.

## How it works

### The exchange routes, and the queue holds the message

A producer publishes to an exchange with a routing key, not straight to a queue. The one exception is the default exchange, where the routing key is the queue name; this chapter uses a named exchange so routing stays explicit. Calling `exchangeDeclare("desk", "direct")` creates a direct exchange where the routing key must match the binding key exactly. Calling `queueDeclare("billing.q", true, false, false, null)` creates the queue: `true` makes it durable across broker restarts, the first `false` marks it non-exclusive so other connections can share it, and the second `false` disables auto-delete so it stays alive after the last consumer disconnects. `queueBind("billing.q", "desk", "billing")` links the queue so only messages with key `billing` arrive.

`basicPublish("desk", "billing", null, body)` sends the payload to `desk` with routing key `billing`, and the direct exchange forwards it to `billing.q`. A message published with key `tax` does not match that binding, so `billing.q` ignores it—and if no binding matches at all, the broker drops the message by default, which is why bindings must exist before publishing. Keep in mind that `fee` is the message body while `billing` is the routing key.

A queue holds messages until a consumer claims them. If two consumers listen on the same queue, each message goes to only one of them rather than both—broadcasting copies is a fanout exchange's job, while a queue's job is single-consumer delivery.

### The message stays unacknowledged until basicAck

In `basicConsume("billing.q", false, callback)`, passing `false` for `autoAck` tells the broker not to mark messages acknowledged on delivery; even after reaching the consumer, the message remains in the broker's unacknowledged set. Inside the callback, `delivery.getEnvelope().getDeliveryTag()` reads the channel's delivery tag, and `basicAck(deliveryTag, false)` confirms that single message (passing `false` for `multiple` ensures earlier unacked tags are not acknowledged in bulk).

Always do the work first and send the ack afterward. If you acknowledge before processing and the worker crashes mid-job, the broker has already removed the message and the work is lost. Process `fee` first, then call `basicAck`.

If the worker crashes before calling `basicAck`, the message stays unacknowledged and the broker redelivers it to another consumer once the channel closes. Unlike `poll()` popping from a local in-memory list, the broker retains ownership of the message until your ack arrives.

### Fanout, direct, and topic

A `fanout` exchange ignores routing keys and sends a copy to every bound queue—so a single publish can deliver `fee` to both `billing.q` and `audit.q`, each with its own independent ack.

A `direct` exchange requires an exact key match: `billing` reaches queues bound with `billing`, while `billing.fee` does not match and a typo silently drops the message. Billing uses `direct` here because one exact key maps to one queue.

A `topic` exchange matches routing keys against wildcard patterns, where `*` matches one word and `#` matches zero or more words—so `billing.fee` matches `billing.*` but not `tax.*`. Despite sharing the word "topic", this is an exchange type in RabbitMQ, not a Kafka append-only log, and an unmatched pattern drops the message just like a mismatched direct key.

| | Fanout | Direct | Topic |
| --- | --- | --- | --- |
| What it is | A copy for every bound queue | Key equals the binding | Key matches a pattern |
| Syntax | `exchangeDeclare(..., "fanout")` | `exchangeDeclare(..., "direct")` | `exchangeDeclare(..., "topic")` |
| When to use | The same body for audit and billing | Routing key `billing` to one queue | A key such as `billing.*` |
| Speed or memory | One publish, many copies | One copy for each matching queue | A pattern check, then a copy per match |
| Common pitfall | Assuming the key still matters | A typo drops the message | Calling it a Kafka topic |

Pick `direct` for billing because the exact routing key `billing` matches that binding, whereas `fanout` broadcasts copies and `topic` is for pattern matching.

This page does not start a broker.

### Ack, nack, and the dead-letter exchange

`basicAck` says the work is done. `basicNack(tag, false, true)` says it failed and asks for requeue, which is right for a brief database outage but dangerous for a poison message: a message that always crashes the worker is redelivered at once, crashes again, and loops forever, starving the queue. `basicNack(tag, false, false)` or `basicReject(tag, false)` drops it from this queue instead. With a dead-letter exchange configured (`x-dead-letter-exchange` on the queue), dropped, expired (TTL), or queue-length-overflow messages are republished to that exchange and land in a dead-letter queue where a human or a slow retry job can inspect them. A common pattern is bounded retries with delay queues, then the dead-letter queue, never an instant infinite requeue.

Two publisher-side settings matter as much. Publisher confirms (`confirmSelect`) tell you the broker accepted the message; without them, a publish into a dead connection can vanish silently. The `mandatory` flag (with a return listener) tells you when a message was unroutable, instead of the default silent drop. Durability needs both halves: a durable queue and persistent messages (`deliveryMode=2`). A durable queue with transient messages survives a restart empty; persistent messages in a non-durable queue disappear with the queue.

Prefetch (`basicQos`) caps unacknowledged messages per consumer. With prefetch 10 and 5 consumers, at most 50 messages are in flight; without a cap, one fast consumer can hoard the whole queue in its buffer while others idle, and a crash redelivers a huge pile at once.

### Quorum queues, not classic mirrored queues

For replicated queues, use quorum queues. A quorum queue replicates with the Raft protocol and needs a majority to accept writes: 3 replicas need 2 alive and tolerate 1 failure; 5 replicas need 3 and tolerate 2. Four replicas also need 3 and still tolerate only 1, so even counts buy nothing; use odd numbers. Classic mirrored queues (`ha-mode` policies) are deprecated and were removed in RabbitMQ 4.0, so do not design new systems on them. Quorum queues are always durable and replicated, which costs more per message than a classic queue; that is the trade for surviving a node loss without losing acknowledged messages, together with publisher confirms.

### Kafka or RabbitMQ?

| | Kafka | RabbitMQ |
| --- | --- | --- |
| What it is | Append-only log with offsets and replay | Broker that routes messages into queues |
| Syntax | Topic, partition, consumer group | Exchange, binding, routing key, queue |
| When to use | Event streams many readers replay | Tasks one worker runs, complex routing |
| Speed or memory | High throughput; disk grows with retention | Lower per-message overhead for routing; messages leave after ack |
| Common pitfall | Using it as a task queue with per-message retries | Expecting replay after ack; there is no offset to rewind |

Pick Kafka when history and replay matter; pick RabbitMQ when routing, per-message ack or nack, priorities, or dead-letter handling matter.

### Failure modes and fixes

| Failure | What happens | Mitigation |
| --- | --- | --- |
| Poison message requeued instantly | Crash-redeliver loop blocks the queue | Bounded retries with delay, then dead-letter queue |
| Publish without confirms | Message lost silently on a dead connection | Publisher confirms plus `mandatory` returns for unroutable messages |
| Durable queue, transient messages | Restart returns an empty queue | Persistent delivery mode as well as a durable queue |
| No prefetch limit | One consumer hoards messages; crash redelivers a pile | Set `basicQos` prefetch to a small number |
## Example

The routing key is `billing` and `autoAck` is false. Guess whether the consumer will read the body and call `basicAck`, or leave the message unacked, before you read the result.

```java
import com.rabbitmq.client.Channel;
import com.rabbitmq.client.Connection;
import com.rabbitmq.client.ConnectionFactory;
import com.rabbitmq.client.DeliverCallback;
import java.nio.charset.StandardCharsets;

public class BillingAck {
    public static void main(String[] args) throws Exception {
        ConnectionFactory factory = new ConnectionFactory();
        factory.setHost("localhost");
        Connection connection = factory.newConnection();
        Channel channel = connection.createChannel();
        channel.exchangeDeclare("desk", "direct");
        channel.queueDeclare("billing.q", true, false, false, null);
        channel.queueBind("billing.q", "desk", "billing");
        channel.basicPublish("desk", "billing", null, "fee".getBytes(StandardCharsets.UTF_8));
        DeliverCallback callback = (consumerTag, delivery) -> {
            String body = new String(delivery.getBody(), StandardCharsets.UTF_8);
            long deliveryTag = delivery.getEnvelope().getDeliveryTag();
            channel.basicAck(deliveryTag, false);
            System.out.println(body);
        };
        channel.basicConsume("billing.q", false, callback);
    }
}
```

The result below is a sample.

```output
fee
```

`exchangeDeclare` creates a direct exchange. `queueBind` attaches the key `billing`. `basicPublish` sends the body `fee` on that key. The `false` on `basicConsume` turns autoAck off. The callback takes the tag and calls `basicAck(deliveryTag, false)`. Only after that does the broker treat this delivery as acknowledged. The printed `fee` is the body.

Now the same delivery, but the callback stops before `basicAck`. Guess whether the broker will redeliver the message or treat it as gone, before you read the next result.

```java
DeliverCallback callback = (consumerTag, delivery) -> {
    String body = new String(delivery.getBody(), StandardCharsets.UTF_8);
    long deliveryTag = delivery.getEnvelope().getDeliveryTag();
    if ("fee".equals(body)) {
        throw new IllegalStateException("worker stopped");
    }
    channel.basicAck(deliveryTag, false);
};
channel.basicConsume("billing.q", false, callback);
```

```output
fee
```

On `fee` the exception fires before `basicAck`. The tag is not acknowledged. When the process or the channel drops, the broker can deliver the unacked `fee` again. The body of the second delivery is `fee` again. That is not `poll()`, because the message was not removed from a local list and finished. It stayed unacknowledged with the broker.

Try it yourself. The binding is `billing` and the publish routing key is `tax`. Why does `billing.q` not receive `fee`?

:::answer
A direct exchange gives the message to a queue only when the routing key equals the binding key. `tax` is not `billing`, so `billing.q` does not take this publish. If no other binding exists, the message is unroutable. Fanout would ignore the key and send a copy. Topic sends it only when the pattern matches.
:::

## Common mistakes

- Calling a crash before `basicAck` a lost message. The message stays unacked, and the broker can redeliver it.
- Treating `ArrayDeque.poll()` as the receive. That removes a local item. Broker redelivery is not `poll()`.
- Sending the ack before the work. The broker has already removed the message and the work is left half done.
- Calling a topic exchange a Kafka topic. Here topic routes by a pattern.
- Leaving a typo in a direct key. With no match, the message can be dropped.

## Summary

- **Direct.** `exchangeDeclare` creates type `direct`, and `queueBind` joins `billing.q` with the key `billing`.
- **Publish.** `basicPublish` sends the body `fee` to the exchange `desk` with the key `billing`.
- **autoAck.** The `false` on `basicConsume` does not acknowledge the delivery by itself.
- **basicAck.** `basicAck(deliveryTag, false)` acknowledges that one tag.
- **Crash.** A crash before `basicAck` leaves the message unacked, so the broker can deliver it again.

The next chapter is ActiveMQ, where a JMS queue gives a message to one consumer and a topic gives a copy to every subscribed consumer.

## Practice

1. A worker always crashes on message `invoice-404` because its amount field is missing, and the code calls `basicNack(tag, false, true)`. What happens to the queue, and what should the code do instead?

:::answer
The message is requeued and redelivered at once, crashes the worker again, and loops, so healthy messages behind it wait. Instead, retry a bounded number of times with delay for transient errors, then nack without requeue so the dead-letter exchange moves `invoice-404` to the dead-letter queue for inspection.
:::

2. A quorum queue has 4 replicas and one node is already down for maintenance. How many more node failures can it tolerate, and what replica count would you choose instead?

:::answer
Four replicas need a majority of 3, so with one node down only 3 remain and it tolerates zero more failures. Choose an odd count: 3 replicas tolerate 1 failure, and 5 tolerate 2, so 5 is the count that actually buys more safety.
:::

## Interview Q&A

:::qa
How do direct, fanout, and topic exchanges differ?
---
Direct demands that the routing key equal the binding key. `billing` goes only to the queue bound with `billing`. Fanout gives a copy to every bound queue and ignores the key. Topic uses a pattern. `billing.fee` matches `billing.*` and does not match `tax.*`. A topic exchange is not a Kafka topic.
:::

:::qa
What do autoAck false and basicAck(deliveryTag, false) mean?
---
The `false` on `basicConsume` tells the broker not to ack the delivery by itself. The message can reach the consumer and still stay unacknowledged. The first argument of `basicAck` is the delivery tag. The second `false` acknowledges only that tag. `true` would acknowledge every unacked message up to that tag in one call.
:::

:::qa
What happens to the message if the process crashes before basicAck?
---
The message stays unacknowledged, so the broker can deliver it again. The body of the next delivery is `fee` again. That is not `poll()`. Pulling an item off a local queue makes it disappear at once. The broker still owns the message until the ack arrives. Keep the ack after the work.
:::

:::qa
Why should the binding exist before the publish?
---
A direct exchange puts a message on a queue only when the routing key matches a binding. `queueBind` attaches the key `billing`, so `basicPublish` on that key carries `fee` to `billing.q`. Without the bind the message is unroutable and is dropped by default. The key `tax` does not match this binding.
:::

**Say it in the interview:** "Producers publish to an exchange; bindings and routing keys decide which queues get a copy." "Ack after the work, nack poison messages to a dead-letter queue, and use quorum queues for replication." 
