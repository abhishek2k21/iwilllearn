---
title: "ActiveMQ"
slug: activemq
section: nosql-kafka
description: "JMS queue ek message ek consumer ko deta hai. Topic har pehle se subscribed consumer ko open deta hai."
tags: ["activemq", "jms", "queue", "topic"]
code: none
template: concept
interview:
  prompt: "Billing must process each fee message exactly by one worker, while every online dashboard must see status open. In 90 seconds: queue or topic in ActiveMQ, and what survives a broker restart?"
  junior: "I will use a topic for both, because topic sends the message to all consumers, and billing consumers can coordinate. Messages are stored by the broker, so restart is fine."
  senior: "A JMS queue gives one message to one consumer, so fee on desk.billing is received once; a topic gives a copy to every subscriber already attached, so both dashboards see open, but a subscriber that joins late misses it unless durable. Delivery needs connection.start before receive works, and AUTO_ACKNOWLEDGE acks on receive, so a crash right after can lose work; client ack after processing is safer. Persistence needs persistent delivery mode plus the broker store, and redelivery limits with a dead-letter queue stop one poison message looping forever."
---

## Why it matters

Agar ek hi queue par do workers lage hon, to `fee` message unmein se sirf ek ko milna chahiye, warna bill do baar ban sakta hai. Wahin `open` jaisa message har us consumer ko milna chahiye jo send se pehle subscribe kar chuka ho. Interviews mein queue aur topic ke beech ka farak aksar JMS ke naam se poocha jaata hai. Asli kaam mein `desk.billing` har message ek worker ko deta hai, jabki `desk.status` har connected subscriber ko `open` ki ek copy bhejta hai.

Asli job mein: purane enterprise Java systems mein orders ke liye JMS queues aur status broadcasts ke liye topics, aksar Spring ke `JmsTemplate` ke through.

## Definition

Do counters socho. Parcel counter par ek parcel sirf ek insaan ko jaata hai. Announcement counter par wahan khade sab log wahi announcement sunte hain, aur baad mein aane wala use miss kar deta hai. JMS queue parcel counter hai aur JMS topic announcement hai.

ActiveMQ ek JMS message broker hai. Queue har message ko sirf ek consumer tak pahunchata hai (point-to-point), jabki topic har message ki copy un sabhi consumers ko deta hai jo pehle se subscribe kar chuke hain (publish-subscribe). Interviews mein ab bhi JMS bola jaata hai, halanki naya package naam Jakarta Messaging hai; is chapter ka client classic `javax.jms` calls dikhata hai.

Chhote example se samjhein: queue `desk.billing` par bheja gaya `fee` sirf ek consumer tak jaata hai, jabki topic `desk.status` par bheja gaya `open` pehle se jude dono consumers ko milta hai.

## How it works

### Connection, session, aur destination

`ActiveMQConnectionFactory` broker ka URL leta hai, jahan `tcp://localhost:61616` classic OpenWire port hai. `createConnection` se connection banta hai aur `connection.start()` delivery shuru karta hai. Agar aap `start` call nahi karenge, to consumer `receive` par atka rahega chahe producer message bhej chuka ho—isliye `start` receive se pehle hona zaroori hai, aur is sample mein yeh session banane se pehle hai.

`createSession(false, Session.AUTO_ACKNOWLEDGE)` do cheezein set karta hai. `false` ka matlab hai ki session transacted nahi hai, isliye har `send` apna message turant broker ko de deta hai. `AUTO_ACKNOWLEDGE` ka matlab hai ki `receive` safal hote hi session delivery ko khud acknowledge kar deta hai. RabbitMQ ki tarah yahan aapko `basicAck` alag se nahi likhna padta; yeh kaam session mode khud kar deta hai.

Destination do tarah ki hoti hai: `createQueue("desk.billing")` queue banata hai aur `createTopic("desk.status")` topic banata hai. Producer `createProducer` se judta hai, `createTextMessage("fee")` se text message banta hai, aur `send` use broker tak bhejta hai. Consumer `createConsumer` se usi destination par lagta hai, aur `receive(1000)` ek second tak message ka wait karta hai—agar us dauran koi message na aaye to yeh `null` lautata hai.

### Queue ek consumer ko deta hai

Queue point-to-point hoti hai, isliye ek `fee` message do consumers ko nahi milta. Broker woh delivery unmein se kisi ek ko deta hai aur doosra consumer use nahi dekhta. Agar do messages aayein to woh do alag deliveries hoti hain, aur har ek ko ek consumer uthata hai. Dono ko wahi message mil jaaye to `fee` do baar process ho sakta hai, isliye queue tab chunein jab ek kaam sirf ek worker ko karna ho.

Message queue par tab tak rukta hai jab tak koi consumer use utha na le ya woh expire na ho jaaye. Agar koi consumer baad mein bhi connect kare, tab bhi use pending `fee` mil sakta hai. Yeh topic se bahut bada farak hai, kyunki topic purana `open` message late aane wale subscriber ko apne aap nahi deta.

Sample mein ek consumer `desk.billing` se `fee` padhta hai. Doosra consumer usi message ki doosri copy print nahi karta kyunki copy banti hi nahi. Arrays mein `A:fee` aur `B:fee` rakh kar yeh rule nahi dikhaya ja sakta, kyunki asli client `receive` se ek hi body laata hai.

### Topic tabhi deta hai jab subscriber pehle se juda ho

Topic publish-subscribe par kaam karta hai. `createConsumer` topic par subscribe karta hai, aur kyunki dono consumers `send` se pehle ban chuke hain, isliye dono ko `open` milta hai. Yahan ek message split nahi hota, balki dono ko alag copies milti hain. Agar yeh queue hoti to ek consumer `open` leta aur doosra `null` dekh sakta tha. Topic tab chunein jab har online listener ko wahi khabar chahiye ho, jaise koi status update.

Jo consumer `send` ke baad subscribe karega woh `open` miss kar dega, kyunki broker non-durable topic messages ko late aane walon ke liye rok kar nahi rakhta. Offline subscribers ke liye messages bachane hon to durable subscription banana padta hai, jisme broker subscriber ka naam yaad rakhta hai—is chapter mein woh setup nahi hai. Yahan dono consumers pehle se jude hain, isliye dono ko `open` milta hai.

`AUTO_ACKNOWLEDGE` har consumer ki apni copy par alag se lagta hai. Ek consumer ka `receive` doosre ki copy ko acknowledge nahi karta, isliye har subscriber ko apna `receive` khud call karna hota hai.

| | Queue | Topic |
| --- | --- | --- |
| Kya hai | Ek message ek consumer ko | Har subscribed consumer ko copy |
| Syntax | `createQueue("desk.billing")` | `createTopic("desk.status")` |
| Kab use karo | `fee` ek worker process kare | `open` har online listener sun le |
| Speed ya memory | Ek delivery, phir message queue se hat jaata hai | Har subscriber ko alag copy |
| Common pitfall | Dono consumers ko wahi `fee` dena | Send ke baad subscribe karna |

Kaam ek consumer ko dena ho to queue chunein, aur har pehle se jude listener ko wahi khabar deni ho to topic chunein, kyunki queue ek delivery deta hai aur topic har subscriber ko copy deta hai.

Is page par broker start nahi hota.

### ActiveMQ Classic aur ActiveMQ Artemis alag hain

Do alag brokers ActiveMQ naam share karte hain. ActiveMQ Classic is chapter wala purana broker hai: port 61616 par OpenWire protocol, `javax.jms` client, aur default message store KahaDB. ActiveMQ Artemis naya, alag broker hai (asal mein HornetQ): uska apna tez journal, core protocol ke saath AMQP, MQTT aur OpenWire support, aur ek address model jahan address par anycast routing wali queues hoti hain (ek consumer, queue ki tarah) ya multicast routing hoti hai (har subscription ko copy, topic ki tarah). Naya development Artemis par hota hai, lekin Classic systems purani jobs mein ab bhi aam hain, aur interviewers aksar sirf "ActiveMQ" kehte hain jab matlab Classic JMS hota hai. Saaf batao ki aap kis ki baat kar rahe ho.

### Persistence: delivery mode aur store dono

Queue ka message late consumer ke liye rakhna broker restart ke baad tabhi kaam karta hai jab message persistent ho. JMS mein `DeliveryMode.PERSISTENT` (producers ka default) broker ko kehta hai ki send acknowledge karne se pehle message apne store mein likhe, Classic par KahaDB mein; `NON_PERSISTENT` messages memory mein rehte hain aur restart par gayab ho sakte hain, speed ke badle. Store ka hisaab kisi bhi disk ki tarah lagao: 2 KB ke 50,000 waiting messages kam se kam 100 MB payload hain, aur KahaDB journal aur index files iske upar overhead jodti hain. Store bhar jaaye to producers block ya fail hote hain, isliye sirf queue depth nahi, store usage bhi dekho.

Durable subscriptions late-topic wali problem fix karti hain: client ID aur subscription name ke saath `createDurableSubscriber` broker ko us subscriber ko yaad rakhne aur uske offline rehte topic messages rokne ko kehta hai. Keemat yeh hai ki bhooli hui durable subscription hamesha messages jama karti rehti hai, isliye subscriber retire ho to jaan-boojh kar unsubscribe karo.

### Ack modes aur redelivery

`AUTO_ACKNOWLEDGE` `receive` ke return hote hi ack kar deta hai, jisse processing crash ho to kaam kho sakta hai. `CLIENT_ACKNOWLEDGE` processing ke baad ack karne deta hai, aur transacted session receives aur sends ko ek saath commit karta hai. Message baar-baar fail ho to broker use redelivery limit tak redeliver karta hai aur phir dead-letter queue mein bhej deta hai (Classic par default `ActiveMQ.DLQ`), taaki ek poison message queue ko hamesha na roke. Prefetch yahan bhi zaroori hai: broker consumers ko prefetch limit tak messages push karta hai, isliye ek slow consumer kai messages rok sakta hai jabki baaki khaali baithe hain.

### Failure modes aur unke fix

| Failure | Kya hota hai | Fix |
| --- | --- | --- |
| Non-persistent messages, broker restart | Waiting messages gayab ho jaate hain | Jo kaam survive karna chahiye, uske liye `PERSISTENT` delivery |
| Topic subscriber offline, durable nahi | Beech mein bheje saare messages miss ho jaate hain | Stable client ID ke saath durable subscription |
| Bhooli hui durable subscription | Messages jama hokar store bhar dete hain | Retire hue subscribers ko unsubscribe karo; store usage dekho |
| Poison message | Bina rukhe redelivery queue ko rok deti hai | Redelivery limit aur dead-letter queue |
## Example

Queue `desk.billing` par ek `fee` jaata hai. `receive` `fee` dikhayega ya doosri copy bhi banegi, yeh pehle guess karo.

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

Neeche ka result sample hai.

```output
fee
```

Factory `tcp://localhost:61616` se banti hai. `start` delivery kholta hai. Session transacted nahi hai, aur mode `AUTO_ACKNOWLEDGE` hai. Producer `fee` queue `desk.billing` par bhejta hai. Ek consumer `receive` se wahi text padhta hai. Doosra consumer is code mein hai hi nahi, kyunki yeh message usi ek delivery ka hai. Doosra haath isi `fee` ko nahi dekhega.

Topic par do consumers pehle se subscribed hain. Dono `open` paayenge ya sirf ek, yeh pehle guess karo.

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

`first` aur `second` send se pehle `createConsumer` se jude hain. Producer `open` topic `desk.status` par bhejta hai. Dono `receive` apni copy padhte hain. Lines dono `open` hain. Yeh queue jaisa split nahi hai. Jo consumer send ke baad banta, use yeh purana `open` nahi milta.

Khud try karo. `desk.billing` par do consumers hon aur ek `fee` jaaye. Kitne consumers `fee` print karenge?

:::answer
Ek consumer print karega. Queue ek message ek consumer ko deta hai. Doosra consumer usi `fee` ki copy nahi paata. Topic hota to dono `fee` print karte, agar dono send se pehle subscribe kar chuke hote. Yahan destination queue hai, isliye delivery ek hai.
:::

## Common mistakes

- Queue par do consumers ko wahi `fee` de dena. Bill do baar ban sakta hai.
- Topic consumer ko send ke baad banana. Woh `open` miss kar deta hai.
- `connection.start()` bhool jaana. `receive` message ke aane par bhi khali wait karta rehta hai.
- `AUTO_ACKNOWLEDGE` ko RabbitMQ ke `basicAck` jaisa manual call samajh lena. Yahan session `receive` ke baad acknowledge karta hai.
- Durable subscription ke bina late subscriber ko purana `open` dene ki ummeed rakhna.

## Summary

- **Queue.** `desk.billing` par `fee` ek consumer ko milta hai, aur doosra consumer wahi message nahi dekhta.
- **Topic.** `desk.status` par do pehle se jude consumers dono `open` paate hain.
- **Start.** `connection.start()` delivery kholta hai, isliye `receive` message dekh sakta hai.
- **Session.** `createSession(false, Session.AUTO_ACKNOWLEDGE)` transacted nahi hai, aur receive ke baad acknowledge hota hai.
- **Late listener.** Send ke baad bana consumer purana topic message apne aap nahi paata.

Yeh course yahin khatam hota hai, aur DevOps path par agla course Git, Linux and DevOps hai.

## Practice

1. Ek producer queue par `NON_PERSISTENT` delivery se 200 order messages bhejta hai, koi consumer nahi chal raha, aur broker restart ho jaata hai. Baad mein consumers ko kya milega, aur kaunsa ek change ise fix karega?

:::answer
Unhe kuch bhi nahi mil sakta: non-persistent messages memory mein rehte hain aur restart par gayab ho sakte hain, chahe queue khud bachi rahe. `DeliveryMode.PERSISTENT` se bhejne par broker acknowledge karne se pehle unhe KahaDB mein likhta hai, isliye woh restart ke baad bhi bache rehte hain.
:::

2. Ek reporting service status topic ko subscribe karti hai, ek ghante offline rehti hai, aur updates miss nahi kar sakti. Use kis subscription type ki zaroorat hai, aur isse kaunsa naya risk banta hai?

:::answer
Use stable client ID aur subscription name ke saath durable subscription chahiye, taaki broker uske offline rehte topic messages roke rakhe. Naya risk jama hona hai: service kabhi wapas na aaye aur koi use unsubscribe na kare, to ruke hue messages store bharte rehte hain.
:::

## Interview Q&A

:::qa
JMS queue aur topic mein farak kya hai?
---
Queue ek message ek consumer ko deta hai. `desk.billing` par `fee` ek `receive` mein aata hai, aur doosra consumer wahi body nahi dekhta. Topic har us consumer ko copy deta hai jo pehle se subscribed hai. `desk.status` par `open` dono consumers ko milta hai. Queue kaam ek haath ko deta hai. Topic status har online listener ko deta hai.
:::

:::qa
connection.start session se pehle kyun hai?
---
`start` delivery kholta hai. Bina start ke consumer `receive` par wait karta rehta hai, chahe `fee` ya `open` broker tak pahunch chuka ho. Is sample mein `connection.start()` session banane se pehle call hota hai. Producer baad mein `send` karta hai, aur `receive` tab message dekh sakta hai.
:::

:::qa
AUTO_ACKNOWLEDGE kya karta hai?
---
`createSession` ka doosra argument `Session.AUTO_ACKNOWLEDGE` hai. `receive` jab message lautata hai, session us delivery ko acknowledge kar deta hai. Aap alag `basicAck` nahi likhte. Pehla argument `false` hai, isliye session transacted nahi hai aur send turant broker ko jaata hai. Topic par har consumer apni copy khud receive karta hai.
:::

:::qa
Do consumers topic par open kyun dono paate hain?
---
Dono `createConsumer` send se pehle topic `desk.status` par lagte hain. Producer `open` bhejta hai. Topic har subscribed consumer ko copy deta hai, isliye dono `receive` `open` laute hain. Queue hota to ek hi consumer body leta. Jo consumer send ke baad subscribe kare, use yeh purana `open` nahi milta.
:::

**Interview mein aise bolo:** "JMS queue ek consumer ko deti hai; topic har current subscriber ko copy deti hai, aur durable subscriptions offline walon ko yaad rakhti hain." "ActiveMQ Classic KahaDB use karta hai; Artemis anycast aur multicast addresses wala naya broker hai." 
