---
title: "ActiveMQ"
slug: activemq
section: nosql-kafka
description: "A JMS queue gives one message to one consumer. A topic gives open to every consumer that already subscribed."
tags: ["activemq", "jms", "queue", "topic"]
code: none
template: concept
interview:
  prompt: "Billing must process each fee message exactly by one worker, while every online dashboard must see status open. In 90 seconds: queue or topic in ActiveMQ, and what survives a broker restart?"
  junior: "I will use a topic for both, because topic sends the message to all consumers, and billing consumers can coordinate. Messages are stored by the broker, so restart is fine."
  senior: "A JMS queue gives one message to one consumer, so fee on desk.billing is received once; a topic gives a copy to every subscriber already attached, so both dashboards see open, but a subscriber that joins late misses it unless durable. Delivery needs connection.start before receive works, and AUTO_ACKNOWLEDGE acks on receive, so a crash right after can lose work; client ack after processing is safer. Persistence needs persistent delivery mode plus the broker store, and redelivery limits with a dead-letter queue stop one poison message looping forever."
---

## Why it matters

When two workers listen on the same queue, a message like `fee` should go to only one of them so the bill is never built twice. By contrast, a status message like `open` should reach every consumer that subscribed before it was sent. Interviewers frequently ask you to distinguish queues from topics, often using the older JMS terminology. In production, `desk.billing` delivers each message to one worker, while `desk.status` sends a copy of `open` to every connected subscriber.

Where you'll see this in a real job: older enterprise Java systems using JMS queues for orders and topics for status broadcasts, often through Spring's `JmsTemplate`.

## Definition

Think of two counters. At the parcel counter, one parcel goes to exactly one person. At the announcement counter, everyone standing there hears the same announcement, and anyone who arrives later misses it. A JMS queue is the parcel counter and a JMS topic is the announcement.

ActiveMQ is a JMS message broker. A queue delivers each message to a single consumer (point-to-point), whereas a topic delivers a copy of each message to every consumer that is already subscribed (publish-subscribe). Although interviews still refer to JMS, the newer package name is Jakarta Messaging; the client in this chapter uses the classic `javax.jms` calls.

For example, sending `fee` to the queue `desk.billing` reaches one consumer, while sending `open` to the topic `desk.status` reaches both consumers that were attached beforehand.

## How it works

### Connection, session, and destination

`ActiveMQConnectionFactory` takes the broker URL, with `tcp://localhost:61616` serving as the classic OpenWire port. Calling `createConnection` builds the connection, and `connection.start()` begins message delivery. Without calling `start`, a consumer blocks on `receive` even after the producer has sent a message, so `start` must run before receiving—here, right before creating the session.

Calling `createSession(false, Session.AUTO_ACKNOWLEDGE)` configures two behaviors. Passing `false` makes the session non-transacted, so each `send` hands its message to the broker immediately. Setting `AUTO_ACKNOWLEDGE` tells the session to acknowledge delivery automatically as soon as `receive` returns successfully. Unlike RabbitMQ, where you call `basicAck` manually, the session mode handles acknowledgment for you here.

A destination can take one of two shapes: `createQueue("desk.billing")` creates a queue, and `createTopic("desk.status")` creates a topic. You attach a producer with `createProducer`, wrap text with `createTextMessage("fee")`, and call `send` to push it to the broker. On the reading side, `createConsumer` attaches to the same destination, and `receive(1000)` waits up to one second for a message before returning `null` if none arrives.

### A queue gives the message to one consumer

A queue uses point-to-point delivery, so a single `fee` message never goes to two consumers. The broker hands that delivery to one consumer, and the other consumer never sees it. Sending two messages creates two separate deliveries, each picked up by one consumer. If both workers received the same message, `fee` could be processed twice, so you choose a queue whenever each job should go to a single worker.

A message stays on the queue until a consumer claims it or it expires. Even a consumer that connects later can still pick up a pending `fee`, which is a major difference from a topic—a topic does not automatically hand an earlier `open` message to a late subscriber.

In the sample, one consumer reads `fee` from `desk.billing`. A second consumer does not print another copy because the broker never duplicates the message; simply storing `A:fee` and `B:fee` in arrays wouldn't reflect this behavior, whereas a real client pulls a single body from `receive`.

### A topic delivers only when the subscriber is already attached

A topic uses publish-subscribe delivery. Calling `createConsumer` subscribes to the topic, and because both consumers exist before `send` runs, both receive `open`. The broker does not split one message—it sends two separate copies. On a queue, one consumer would take `open` and the other would get `null`. Choose a topic when every online listener needs the same broadcast, such as a status update.

Any consumer that subscribes after `send` misses `open`, because the broker does not hold non-durable topic messages for latecomers. Keeping messages for offline subscribers requires a durable subscription where the broker remembers the subscriber's name, which this chapter does not configure. Here, both consumers are attached up front, so both receive `open`.

`AUTO_ACKNOWLEDGE` applies independently to each consumer's own copy. One consumer calling `receive` does not acknowledge the other consumer's copy, so each subscriber must call `receive` for itself.

| | Queue | Topic |
| --- | --- | --- |
| What it is | One message to one consumer | A copy for every subscribed consumer |
| Syntax | `createQueue("desk.billing")` | `createTopic("desk.status")` |
| When to use | One worker processes `fee` | Every online listener hears `open` |
| Speed or memory | One delivery, then the message leaves the queue | A separate copy for each subscriber |
| Common pitfall | Giving the same `fee` to both consumers | Subscribing after the send |

Choose a queue when one consumer should take the work, and choose a topic when every already attached listener should hear the same news, because a queue gives one delivery and a topic gives copies.

This page does not start a broker.

### ActiveMQ Classic is not ActiveMQ Artemis

Two different brokers share the ActiveMQ name. ActiveMQ Classic is the older broker in this chapter: OpenWire protocol on port 61616, `javax.jms` client, and KahaDB as the default message store. ActiveMQ Artemis is the newer, separate broker (originally HornetQ): its own high-performance journal, core protocol plus AMQP, MQTT, and OpenWire support, and an address model where an address has queues with anycast routing (one consumer, like a queue) or multicast routing (a copy per subscription, like a topic). Artemis is where new development happens, but Classic systems are still common in older jobs, and interviewers often say just "ActiveMQ" while meaning Classic JMS. Name which one you mean.

### Persistence: delivery mode plus the store

A queue keeping a message for a late consumer only works across a broker restart if the message is persistent. In JMS, `DeliveryMode.PERSISTENT` (the default for producers) tells the broker to write the message to its store, KahaDB on Classic, before acknowledging the send; `NON_PERSISTENT` messages live in memory and can vanish on restart, in exchange for speed. Size the store like any disk: 50,000 waiting messages of 2 KB each are at least 100 MB of payload, and KahaDB journal and index files add overhead on top. A full store makes producers block or fail, so monitor store usage, not just queue depth.

Durable subscriptions fix the late-topic problem: `createDurableSubscriber` with a client ID and subscription name makes the broker remember that subscriber and hold topic messages while it is offline. The cost is that a forgotten durable subscription keeps accumulating messages forever, so unsubscribe deliberately when a subscriber retires.

### Ack modes and redelivery

`AUTO_ACKNOWLEDGE` acks when `receive` returns, which can lose work if processing then crashes. `CLIENT_ACKNOWLEDGE` lets you ack after processing, and a transacted session commits receives and sends together. When a message keeps failing, the broker redelivers it up to a redelivery limit and then moves it to the dead-letter queue (`ActiveMQ.DLQ` by default on Classic), so one poison message does not block the queue forever. Prefetch matters here too: the broker pushes messages to consumers up to a prefetch limit, so one slow consumer can hold many messages hostage while others idle.

### Failure modes and fixes

| Failure | What happens | Mitigation |
| --- | --- | --- |
| Non-persistent messages, broker restarts | Waiting messages vanish | `PERSISTENT` delivery for work that must survive |
| Topic subscriber offline, not durable | It misses every message sent meanwhile | Durable subscription with a stable client ID |
| Forgotten durable subscription | Messages accumulate and fill the store | Unsubscribe retired subscribers; monitor store usage |
| Poison message | Endless redelivery blocks the queue | Redelivery limit plus the dead-letter queue |
## Example

One `fee` goes to the queue `desk.billing`. Guess whether `receive` will show `fee` or a second copy will also be built, before you read the result.

```java
import javax.jms.Connection;
import javax.jms.ConnectionFactory;
import javax.jms.MessageConsumer;
import javax.jms.MessageProducer;
import javax.jms.Queue;
import javax.jms.Session;
import javax.jms.TextMessage;
import org.apache.activemq.ActiveMQConnectionFactory;

public class QueueFee {
    public static void main(String[] args) throws Exception {
        ConnectionFactory factory = new ActiveMQConnectionFactory("tcp://localhost:61616");
        Connection connection = factory.createConnection();
        connection.start();
        Session session = connection.createSession(false, Session.AUTO_ACKNOWLEDGE);
        Queue queue = session.createQueue("desk.billing");
        MessageProducer producer = session.createProducer(queue);
        MessageConsumer consumer = session.createConsumer(queue);
        producer.send(session.createTextMessage("fee"));
        TextMessage message = (TextMessage) consumer.receive(1000);
        System.out.println(message.getText());
    }
}
```

The result below is a sample.

```output
fee
```

The factory is built from `tcp://localhost:61616`. `start` opens delivery. The session is not transacted, and the mode is `AUTO_ACKNOWLEDGE`. The producer sends `fee` on the queue `desk.billing`. One consumer reads that text with `receive`. A second consumer is not in this code, because this message is one delivery. Another hand will not see this same `fee`.

Two consumers are already subscribed on the topic. Guess whether both will receive `open` or only one will, before you read the next result.

```java
import javax.jms.Connection;
import javax.jms.ConnectionFactory;
import javax.jms.MessageConsumer;
import javax.jms.MessageProducer;
import javax.jms.Session;
import javax.jms.TextMessage;
import javax.jms.Topic;
import org.apache.activemq.ActiveMQConnectionFactory;

public class TopicOpen {
    public static void main(String[] args) throws Exception {
        ConnectionFactory factory = new ActiveMQConnectionFactory("tcp://localhost:61616");
        Connection connection = factory.createConnection();
        connection.start();
        Session session = connection.createSession(false, Session.AUTO_ACKNOWLEDGE);
        Topic topic = session.createTopic("desk.status");
        MessageConsumer first = session.createConsumer(topic);
        MessageConsumer second = session.createConsumer(topic);
        MessageProducer producer = session.createProducer(topic);
        producer.send(session.createTextMessage("open"));
        TextMessage left = (TextMessage) first.receive(1000);
        TextMessage right = (TextMessage) second.receive(1000);
        System.out.println(left.getText());
        System.out.println(right.getText());
    }
}
```

```output
open
open
```

`first` and `second` are attached with `createConsumer` before the send. The producer sends `open` on the topic `desk.status`. Both `receive` calls read their own copy. Both lines are `open`. This is not a queue-style split. A consumer created after the send does not receive this old `open`.

Try it yourself. Two consumers sit on `desk.billing` and one `fee` is sent. How many consumers print `fee`?

:::answer
One consumer prints it. A queue gives one message to one consumer. The other consumer does not get a copy of that `fee`. On a topic both would print `fee`, if both had subscribed before the send. The destination here is a queue, so there is one delivery.
:::

## Common mistakes

- Giving the same `fee` to two consumers on a queue. The bill can be built twice.
- Creating the topic consumer after the send. It misses `open`.
- Forgetting `connection.start()`. `receive` keeps waiting even after the message has arrived.
- Treating `AUTO_ACKNOWLEDGE` as a manual `basicAck` call like RabbitMQ. Here the session acknowledges after `receive`.
- Expecting a late subscriber to receive the old `open` without a durable subscription.

## Summary

- **Queue.** On `desk.billing`, `fee` reaches one consumer, and another consumer does not see that message.
- **Topic.** On `desk.status`, two consumers that were already attached both receive `open`.
- **Start.** `connection.start()` opens delivery, so `receive` can see the message.
- **Session.** `createSession(false, Session.AUTO_ACKNOWLEDGE)` is not transacted, and the acknowledge follows `receive`.
- **Late listener.** A consumer created after the send does not receive the old topic message on its own.

This course ends here, and the next course on the DevOps path is Git, Linux and DevOps.

## Practice

1. A producer sends 200 order messages with `NON_PERSISTENT` delivery to a queue, no consumer is running, and the broker restarts. What do consumers find afterwards, and what one change fixes it?

:::answer
They may find nothing: non-persistent messages live in memory and can vanish on restart even though the queue itself still exists. Sending with `DeliveryMode.PERSISTENT` makes the broker write them to KahaDB before acknowledging, so they survive the restart.
:::

2. A reporting service subscribes to a status topic, goes offline for an hour, and must not miss updates. Which subscription type does it need, and what new risk does that create?

:::answer
It needs a durable subscription with a stable client ID and subscription name, so the broker holds topic messages while it is offline. The new risk is accumulation: if the service never returns and nobody unsubscribes it, held messages keep filling the store.
:::

## Interview Q&A

:::qa
What is the difference between a JMS queue and a topic?
---
A queue gives one message to one consumer. On `desk.billing`, `fee` arrives in one `receive`, and another consumer does not see that body. A topic gives a copy to every consumer that already subscribed. On `desk.status`, both consumers receive `open`. A queue gives the work to one hand. A topic gives a status to every online listener.
:::

:::qa
Why does connection.start come before the session?
---
`start` opens delivery. Without start, the consumer keeps waiting on `receive` even after `fee` or `open` has reached the broker. In this sample `connection.start()` is called before the session is created. The producer sends later, and `receive` can then see the message.
:::

:::qa
What does AUTO_ACKNOWLEDGE do?
---
The second argument of `createSession` is `Session.AUTO_ACKNOWLEDGE`. When `receive` returns a message, the session acknowledges that delivery. You do not write a separate `basicAck`. The first argument is `false`, so the session is not transacted and the send goes to the broker at once. On a topic each consumer receives its own copy.
:::

:::qa
Why do both topic consumers receive open?
---
Both `createConsumer` calls attach to the topic `desk.status` before the send. The producer sends `open`. A topic gives a copy to every subscribed consumer, so both `receive` calls return `open`. On a queue only one consumer would take the body. A consumer that subscribes after the send does not receive this old `open`.
:::

**Say it in the interview:** "A JMS queue delivers to one consumer; a topic copies to every current subscriber, and durable subscriptions remember offline ones." "ActiveMQ Classic uses KahaDB; Artemis is the newer broker with anycast and multicast addresses." 
