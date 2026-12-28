---
title: "RabbitMQ"
slug: rabbitmq
section: nosql-kafka
description: "Direct exchange routing key billing se queue tak pahunchta hai. Message basicAck tak unacknowledged rehta hai."
tags: ["rabbitmq", "amqp", "ack"]
code: none
template: concept
interview:
  prompt: "Orders must route billing.fee to billing, copy every event to audit, and a poison message keeps crashing the consumer. In 90 seconds: exchanges, acks, and dead-letter handling?"
  junior: "I will use one queue and let consumers filter messages themselves. Auto-ack is simpler, and if a message crashes the consumer, RabbitMQ will discard it after restart."
  senior: "Routing belongs in the exchange: direct needs exact key match, fanout copies to every bound queue for audit, and topic patterns like billing.* match billing.fee but not tax.fee. I consume with autoAck false and basicAck the delivery tag only after processing, so a crash before ack redelivers instead of losing the order; basicAck with multiple true would ack everything up to that tag, a subtle loss. Poison messages get nack without requeue into a dead-letter exchange after a redelivery cap, and quorum queues replace classic mirrored queues for replicated durability."
---

## Why it matters

Kafka messages ko log mein rakhta hai taaki doosra group unhe dubara padh sake. Wahin billing ka `fee` message ek queue ko milna chahiye aur kaam poora hone ke baad acknowledge hona chahiye—agar worker `basicAck` se pehle crash ho jaaye, to broker us message ko kisi aur ko dubara bhej sakta hai. Interviews mein exchange, binding, aur ack ko alag-alag samjhana hota hai, aur asli kaam mein `direct` exchange `billing` routing key ko queue tak bhejta hai jabki `basicAck` kaam poora hone ki confirmation deta hai.

Asli job mein: emails, invoices aur image jobs ke task queues, jahan har job ek baar chale aur failed jobs ke liye dead-letter queue ho.

## Definition

Post office ki sorting desk socho. Aap letter seedha worker ki tray mein nahi daalte; desk address label padhti hai aur letter sahi tray mein daal deti hai. Exchange wahi desk hai, routing key wahi label hai, aur queue wahi tray hai.

RabbitMQ ek message broker hai jahan producer *exchange* par publish karta hai, *binding* routing key ke hisaab se message ko *queue* mein bhejti hai, aur consumer `basicConsume` se padhta hai. Jab `autoAck` `false` ho, to deliver hua message `basicAck` call hone tak unacknowledged rehta hai.

Chhote example se samjhein: `direct` exchange `desk` par `billing.q` queue routing key `billing` se judi hai, isliye `fee` us queue mein jaata hai aur `basicAck(deliveryTag, false)` us ek delivery ko acknowledge karta hai.

## How it works

### Exchange route karta hai, queue message rakhti hai

Producer exchange par routing key ke saath publish karta hai, seedhe queue mein nahi. Ek exception default exchange hai, jahan routing key hi queue ka naam hoti hai; is chapter mein named exchange hai taaki routing saaf dikhe. `exchangeDeclare("desk", "direct")` ek direct exchange banata hai jahan routing key binding key se bilkul match honi chahiye. `queueDeclare("billing.q", true, false, false, null)` queue banata hai: pehla `true` durable hai taaki restart par queue rahe, doosra `false` non-exclusive hai taaki aur connections use kar sakein, aur teesra `false` auto-delete band karta hai taaki consumer hatne par queue gayab na ho. `queueBind("billing.q", "desk", "billing")` se sirf `billing` key wale messages is queue mein aate hain.

`basicPublish("desk", "billing", null, body)` message ko `desk` par key `billing` ke saath bhejta hai, aur direct exchange use `billing.q` mein daal deta hai. Agar key `tax` ho to woh match nahi karegi, aur agar koi binding match na ho to broker message ko drop kar deta hai—isliye bind hamesha publish se pehle hona chahiye. Dhyan rakhein ki `fee` message body hai aur `billing` routing key.

Queue message ko tab tak rakhti hai jab tak koi consumer use utha na le. Agar ek queue par do consumers hon, to har message kisi ek ko hi jaata hai, dono ko copy nahi milti—broadcast karna fanout exchange ka kaam hai, queue ka kaam single delivery hai.

### basicAck tak message unacknowledged rehta hai

`basicConsume("billing.q", false, callback)` mein doosra argument `false` (`autoAck`) broker ko batata hai ki message pahunchte hi khud ack na kare; consumer ke paas aane ke baad bhi message unacked rehta hai. Callback `delivery.getEnvelope().getDeliveryTag()` se us delivery ka tag padhta hai, aur `basicAck(deliveryTag, false)` sirf usi ek tag ko confirm karta hai (`multiple = false` rakhne se pichhle saare unacked messages ek saath ack nahi hote).

Hamesha pehle kaam poora karein aur ack baad mein bhejein. Agar aapne pehle `basicAck` bhej diya aur process crash ho gaya, to broker message hata chuka hoga aur kaam adhoora reh jayega—isliye pehle `fee` process karein, phir `basicAck` call karein.

Agar worker `basicAck` se pehle crash ho jaaye, to channel band hote hi broker us unacked message ko kisi doosre consumer ko dubara de sakta hai. Yeh local list se `poll()` karne jaisa nahi hai; jab tak ack nahi aata, broker message ko apni zimmedari mein rakhta hai.

### Fanout, direct, aur topic

`fanout` exchange routing key ko ignore kar ke har bound queue ko copy bhejta hai—ek hi publish `billing.q` aur `audit.q` dono ko `fee` de sakta hai, aur har queue ka apna alag ack hota hai.

`direct` exchange exact match maangta hai: `billing` key sirf `billing` binding par jaayegi, `billing.fee` match nahi karegi aur ek typo message drop kar sakta hai. Yahan billing path `direct` use karta hai kyunki ek exact key ek queue par jaati hai.

`topic` exchange bindings ko pattern ki tarah dekhta hai jahan `*` ek word aur `#` zero ya zyada words match karta hai—jaise `billing.fee`, `billing.*` se match hota hai par `tax.*` se nahi. Naam ek hone ke bawajood RabbitMQ ka `topic` ek exchange type hai, Kafka ka append-only log nahi, aur galat pattern par message drop ho jaata hai.

| | Fanout | Direct | Topic |
| --- | --- | --- | --- |
| Kya hai | Har bound queue ko copy | Key binding ke barabar | Key pattern se match |
| Syntax | `exchangeDeclare(..., "fanout")` | `exchangeDeclare(..., "direct")` | `exchangeDeclare(..., "topic")` |
| Kab use karo | Audit aur billing dono ko wahi body | Routing key `billing` ek queue ko | `billing.*` jaisi key |
| Speed ya memory | Ek publish, kai copies | Match hui queues ko ek-ek copy | Pattern check, phir match ko copy |
| Common pitfall | Key ka asar maan lena | Typo par message drop | Ise Kafka topic samajh lena |

Billing ke liye `direct` chunein kyunki routing key `billing` is binding se exact match karti hai, jabki `fanout` copies bhejta hai aur `topic` pattern matching ke liye hota hai.

Is page par broker start nahi hota.

### Ack, nack aur dead-letter exchange

`basicAck` kehta hai ki kaam ho gaya. `basicNack(tag, false, true)` kehta hai ki kaam fail hua aur message requeue karo, jo chhoti database outage ke liye sahi hai lekin poison message ke liye khatarnak hai: jo message worker ko hamesha crash karta hai, woh turant redeliver hota hai, phir crash karta hai, aur hamesha loop chalta rehta hai, queue bhukhi reh jaati hai. `basicNack(tag, false, false)` ya `basicReject(tag, false)` use is queue se gira deta hai. Dead-letter exchange configured ho (queue par `x-dead-letter-exchange`), to gire hue, expire hue (TTL) ya queue-length se bahar hue messages us exchange par dubara publish hote hain aur dead-letter queue mein jaate hain, jahan insaan ya slow retry job unhe dekh sakta hai. Aam pattern hai seemit retries delay queues ke saath, phir dead-letter queue; turant infinite requeue kabhi nahi.

Publisher side ki do settings bhi utni hi zaroori hain. Publisher confirms (`confirmSelect`) batate hain ki broker ne message accept kiya; inke bina dead connection par publish chup-chaap gayab ho sakta hai. `mandatory` flag (return listener ke saath) batata hai ki message unroutable tha, default silent drop ki jagah. Durability ke liye dono hisse chahiye: durable queue aur persistent messages (`deliveryMode=2`). Transient messages wali durable queue restart ke baad khaali wapas aati hai; non-durable queue mein persistent messages queue ke saath gayab ho jaate hain.

Prefetch (`basicQos`) har consumer ke unacknowledged messages ki seema lagata hai. Prefetch 10 aur 5 consumers hon to zyada se zyada 50 messages in flight hote hain; seema na ho to ek tez consumer poori queue apne buffer mein bhar sakta hai jabki baaki khaali baithe hain, aur crash par ek bada dher ek saath redeliver hota hai.

### Quorum queues, classic mirrored queues nahi

Replicated queues ke liye quorum queues use karo. Quorum queue Raft protocol se replicate hoti hai aur writes ke liye majority chahiye: 3 replicas ko 2 zinda chahiye aur woh 1 failure jhelti hai; 5 replicas ko 3 chahiye aur woh 2 jhelti hai. Chaar replicas ko bhi 3 chahiye aur woh phir bhi sirf 1 failure jhelti hai, isliye even counts kuch nahi dete; odd numbers use karo. Classic mirrored queues (`ha-mode` policies) deprecated hain aur RabbitMQ 4.0 mein hata di gayi hain, isliye naye systems un par mat banao. Quorum queues hamesha durable aur replicated hoti hain, isliye classic queue ke muqable har message mehenga padta hai; yahi keemat hai node girne par acknowledged messages na khone ki, publisher confirms ke saath.

### Kafka ya RabbitMQ?

| | Kafka | RabbitMQ |
| --- | --- | --- |
| Kya hai | Offsets aur replay wala append-only log | Messages ko queues mein route karne wala broker |
| Syntax | Topic, partition, consumer group | Exchange, binding, routing key, queue |
| Kab use karein | Event streams jinhe kai readers replay karein | Tasks jo ek worker chalaye, complex routing |
| Speed ya memory | High throughput; disk retention ke saath badhta hai | Routing ke liye kam per-message overhead; ack ke baad message chala jaata hai |
| Aam galti | Per-message retries ke saath task queue ki tarah use karna | Ack ke baad replay ki ummeed; rewind karne ko offset nahi hai |

History aur replay zaroori ho to Kafka chuno; routing, per-message ack ya nack, priorities, ya dead-letter handling zaroori ho to RabbitMQ chuno.

### Failure modes aur unke fix

| Failure | Kya hota hai | Fix |
| --- | --- | --- |
| Poison message turant requeue | Crash-redeliver loop queue ko rok deta hai | Delay ke saath seemit retries, phir dead-letter queue |
| Confirms ke bina publish | Dead connection par message chup-chaap kho jaata hai | Publisher confirms aur unroutable messages ke liye `mandatory` returns |
| Durable queue, transient messages | Restart khaali queue wapas laata hai | Durable queue ke saath persistent delivery mode bhi |
| Prefetch limit nahi | Ek consumer messages bhar leta hai; crash par dher redeliver hota hai | `basicQos` prefetch chhota rakho |
## Example

Routing key `billing` hai aur `autoAck` false hai. Consumer body padh kar `basicAck` karega ya message unacked reh jaayega, yeh pehle guess karo.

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

Neeche ka result sample hai.

```output
fee
```

`exchangeDeclare` direct banata hai. `queueBind` key `billing` lagata hai. `basicPublish` body `fee` usi key par bhejta hai. `basicConsume` ka `false` autoAck band karta hai. Callback tag lekar `basicAck(deliveryTag, false)` call karta hai. Uske baad hi broker is delivery ko acknowledge maanta hai. Print `fee` body hai.

Ab wahi delivery, par callback `basicAck` se pehle ruk jaata hai. Broker message ko redeliver karega ya use gayab maanega, yeh pehle guess karo.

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

`fee` par exception `basicAck` se pehle udti hai. Tag acknowledge nahi hota. Process ya channel girte hi broker unacked `fee` ko dubara de sakta hai. Doosri delivery ki body phir `fee` hoti hai. Yeh `poll()` nahi hai, kyunki message local list se nikal kar khatam nahi hua. Woh broker ke paas unacknowledged pada raha.

Khud try karo. Binding `billing` hai aur publish ki routing key `tax` hai. `billing.q` ko `fee` kyun nahi milta?

:::answer
Direct exchange tabhi queue ko message deta hai jab routing key binding key ke barabar ho. `tax` `billing` nahi hai, isliye `billing.q` is publish ko nahi leti. Koi aur binding na ho to message unroutable hota hai. Fanout hota to key ignore hoti aur copy jaati. Topic tab jaata jab pattern match kare.
:::

## Common mistakes

- `basicAck` se pehle crash ko lost message keh dena. Message unacked rehta hai, aur broker use redeliver kar sakta hai.
- `ArrayDeque.poll()` ko receive maan lena. Woh local item hata deta hai. Broker ka redelivery `poll()` nahi hai.
- Ack ko kaam se pehle bhej dena. Broker message hata chuka hota hai aur kaam adhoora reh jaata hai.
- Topic exchange ko Kafka topic keh dena. Yahan topic pattern se route karta hai.
- Direct key mein typo chhod dena. Match na ho to message drop ho sakta hai.

## Summary

- **Direct.** `exchangeDeclare` type `direct` banata hai, aur `queueBind` key `billing` se `billing.q` ko jodta hai.
- **Publish.** `basicPublish` body `fee` exchange `desk` aur key `billing` par bhejta hai.
- **autoAck.** `basicConsume` ka `false` delivery ko khud acknowledge nahi karta.
- **basicAck.** `basicAck(deliveryTag, false)` usi ek tag ko acknowledge karta hai.
- **Crash.** `basicAck` se pehle girne par message unacked rehta hai, isliye broker use dubara de sakta hai.

Agla chapter ActiveMQ hai, jahan JMS queue ek consumer ko deta hai aur topic har subscribed consumer ko copy deta hai.

## Practice

1. Ek worker message `invoice-404` par hamesha crash hota hai kyunki uska amount field gayab hai, aur code `basicNack(tag, false, true)` call karta hai. Queue ka kya hoga, aur code ko iske badle kya karna chahiye?

:::answer
Message requeue hokar turant redeliver hota hai, worker ko phir crash karta hai, aur loop chalta rehta hai, isliye peeche ke healthy messages ruk jaate hain. Iske badle transient errors ke liye delay ke saath seemit baar retry karo, phir bina requeue nack karo taaki dead-letter exchange `invoice-404` ko jaanch ke liye dead-letter queue mein bhej de.
:::

2. Ek quorum queue ke 4 replicas hain aur ek node maintenance ke liye pehle se down hai. Woh aur kitne node failures jhel sakti hai, aur aap kaunsa replica count chunoge?

:::answer
Chaar replicas ko 3 ki majority chahiye, isliye ek node down hone par sirf 3 bachte hain aur woh aur koi failure nahi jhel sakti. Odd count chuno: 3 replicas 1 failure jhelte hain aur 5 replicas 2, isliye asal zyada safety 5 wala count deta hai.
:::

## Interview Q&A

:::qa
Direct, fanout, aur topic exchange alag kaise hain?
---
Direct routing key ko binding key ke barabar maangta hai. `billing` sirf `billing` wali queue ko jaata hai. Fanout har bound queue ko copy deta hai aur key ignore karta hai. Topic pattern maanta hai. `billing.fee` `billing.*` se milta hai aur `tax.*` se nahi milta. Topic exchange Kafka ka topic nahi hai.
:::

:::qa
autoAck false aur basicAck(deliveryTag, false) ka matlab kya hai?
---
`basicConsume` ka `false` kehta hai ki broker delivery par khud ack na kare. Message consumer tak pahunch kar bhi unacknowledged rehta hai. `basicAck` pehla argument delivery tag hai. Doosra `false` sirf usi tag ko acknowledge karta hai. `true` hota to us tag tak ke saare unacked messages ek saath acknowledge ho jaate.
:::

:::qa
basicAck se pehle crash ho to message kya hota hai?
---
Message unacknowledged rehta hai, isliye broker use dubara de sakta hai. Doosri delivery ki body phir `fee` hoti hai. Yeh `poll()` nahi hai. Local queue se item nikaalna message ko turant gayab kar deta hai. Broker tab tak message ka maalik rehta hai jab tak ack na aaye. Ack ko kaam ke baad rakho.
:::

:::qa
Binding publish se pehle kyun honi chahiye?
---
Direct exchange message ko tabhi queue mein daalta hai jab routing key kisi binding se mile. `queueBind` key `billing` lagata hai, isliye `basicPublish` usi key par `fee` ko `billing.q` tak pahunchata hai. Bind na ho to message unroutable hota hai aur default par drop ho jaata hai. Key `tax` is binding se nahi milti.
:::

**Interview mein aise bolo:** "Producers exchange par publish karte hain; bindings aur routing keys tay karte hain ki kin queues ko copy milegi." "Kaam ke baad ack karo, poison messages ko dead-letter queue mein nack karo, aur replication ke liye quorum queues use karo." 
