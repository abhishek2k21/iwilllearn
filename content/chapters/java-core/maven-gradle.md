---
title: "Maven aur Gradle"
slug: maven-gradle
section: java-core
description: "Build tools committed config files (pom.xml ya build.gradle) padh kar coordinates resolve karte hain, code compile karte hain, aur tests chalate hain."
tags: ["maven", "gradle", "build"]
code: none
template: concept
interview:
  prompt: "A fresh machine cannot resolve dependencies, mvn test produces no jar, and Gradle silently skips JUnit 5 tests. In 90 seconds: explain coordinates, scopes, wrappers and each tool's build model."
  junior: "Dependencies download from internet automatically, fresh machine just needs internet. mvn test should make jar because tests passed. Gradle skips tests because test code has no main method."
  senior: "Both tools read committed config, pom.xml or build.gradle, and resolve dependencies by groupId, artifactId and version, with scope separating compile from test-only libraries. The wrapper, mvnw or gradlew, pins the tool version so a fresh machine builds identically. Maven runs a fixed lifecycle: mvn test stops before packaging, mvn package makes the jar. Gradle runs a task graph, more flexible but easier to misconfigure: it needs mavenCentral declared, having no default repository, and useJUnitPlatform, or JUnit 5 tests silently skip while the build stays green."
---

## Why it matters

Asli project me ek file nahi hoti. Darjanon library lagti hain, aur har library ki apni library bhi. Haath se jar file download karke chalana naye laptop par toot jata hai. Build tool yeh kaam sambhalta hai: woh library laata hai, code compile karta hai, test chalata hai, har baar ek jaise.

### Pehle ye 3 baatein

- Library dusro ka likha taiyaar code hai jo hum apne program me use karte hain.
- Compile matlab Java code ko chalane layak banana.
- Jar Java ki band file hai jisme compiled code rehta hai.

## Definition

Maven aur Gradle Java ke do build tool hain. Build matlab code ko compile karke, test chala kar, taiyaar file banana. Dono ek config file padhte hain: Maven ki `pom.xml`, Gradle ki `build.gradle`. Config file me likha hota hai kaun si library chahiye aur kaun sa version. Version matlab library ka number wala roop, jaise `3.4.1`.

## How it works

Har library ka ek coordinate hota hai: `groupId:artifactId:version`. `groupId` banane wale ka naam hai, `artifactId` library ka naam, aur `version` uska number. Neeche wala program yahi coordinate tod kar dikhata hai. Asli project me yeh coordinate `pom.xml` ya `build.gradle` me likha jata hai, aur tool use internet ke bhandar se laata hai. Us bhandar ko repository kehte hain, jaise Maven Central.

Scope batata hai library kab chahiye. Scope matlab dayra. `<scope>test</scope>` wali library sirf test me chalegi, asli program me nahi jayegi. JUnit aisi hi library hai. Bina scope wali library compile aur run dono me rehti hai.

Wrapper ek chhoti script hai: Maven ke liye `mvnw`, Gradle ke liye `gradlew`. Yeh project ke saath rehti hai aur tool ka pakka version khud laati hai. Naye laptop par Maven install na ho, tab bhi `./mvnw test` chalega, aur sabke paas ek hi version rahega.

Maven ka lifecycle pakka hota hai: `compile`, phir `test`, phir `package`. Lifecycle matlab steps ka pakka order. `mvn test` sirf test tak jata hai, jar nahi banata. Jar chahiye to `mvn package` chalao. Gradle task graph chalata hai: kaam chhote task me bante hain aur ek dusre par nirbhar hote hain. Gradle tez aur lachila hai, par galti bhi aasan hai. Gradle me repository khud likhna padta hai, jaise `mavenCentral()`, warna library milegi hi nahi. Aur JUnit 5 ke liye `useJUnitPlatform()` likhna padta hai, warna test chup-chaap skip ho jayenge aur build hari dikhegi.

Farak ek nazar me:

| Baat | Maven | Gradle |
|---|---|---|
| Config file | `pom.xml` | `build.gradle` |
| Kaam ka order | Pakka lifecycle: `compile`, phir `test`, phir `package` | Task graph: chhote task ek dusre par nirbhar hote hain |
| Jar kab banta hai | `mvn package` par, `mvn test` par nahi | Package wala task chalane par |
| Repository | Maven Central pehle se milta hai | `mavenCentral()` khud likhna padta hai, warna library nahi milegi |
| Wrapper | `mvnw` | `gradlew` |

:::check
Q: Sabke laptop par bina install kiye ek hi build tool version chalane ke liye kya use hota hai?
- [x] Wrapper, jaise `mvnw` ya `gradlew`
- [ ] Jar file haath se bhejna
- [ ] `pom.xml` delete karna
Why: Wrapper project ke saath rehta hai aur pakka version khud laata hai.
:::

## Example

Ab chhota program dekho. Yeh ek coordinate ko tod kar uske teen hisse print karta hai. Asli build me yahi coordinate config file me likha jata hai.

```java CoordinateDemo.java run
public class CoordinateDemo {
    public static void main(String[] args) {
        // chhota program, output neeche hai
        String coordinate = "org.springframework.boot:spring-boot-starter-web:3.4.1";
        String[] parts = coordinate.split(":");
        System.out.println(parts[0]);
        System.out.println(parts[1]);
        System.out.println(parts[2]);
    }
}
```

```output
org.springframework.boot
spring-boot-starter-web
3.4.1
```

Har line ka matlab:

- `String coordinate = "org.springframework.boot:spring-boot-starter-web:3.4.1";` — ek library ka poora coordinate hai.
- `String[] parts = coordinate.split(":");` — `:` par todne se teen hisse bane.
- `System.out.println(parts[0]);` — pehla hissa `groupId` hai: `org.springframework.boot` print hua.
- `System.out.println(parts[1]);` — dusra hissa `artifactId` hai: `spring-boot-starter-web` print hua.
- `System.out.println(parts[2]);` — teesra hissa `version` hai: `3.4.1` print hua.

:::check
Q: Maven me `<scope>test</scope>` ka kya matlab hai?
- [x] Library sirf test me chalegi, asli program me nahi jayegi
- [ ] Library do baar download hogi
- [ ] Test skip ho jayenge
Why: Test scope wali library, jaise JUnit, sirf test compile aur test run me rehti hai.
:::

## Common mistakes

- Jar file haath se download karke project me rakhna. Naye laptop par build tootega.
- `mvn test` se jar ki ummeed karna. Jar ke liye `mvn package` chalao.
- Gradle me `mavenCentral()` bhool jana. Library milegi hi nahi.
- Gradle me `useJUnitPlatform()` bhool jana. JUnit 5 test skip honge aur build hari dikhegi.
- Wrapper ki jagah apne laptop wala Maven use karna. Sabke version alag ho jayenge.

## Summary

- Maven `pom.xml` aur Gradle `build.gradle` padh kar build karta hai.
- Library ka coordinate `groupId:artifactId:version` hota hai.
- Test scope wali library sirf test me rehti hai.
- Wrapper (`mvnw`, `gradlew`) sabke paas ek hi tool version rakhta hai.
- Maven ka lifecycle pakka hai: `mvn package` jar banata hai. Gradle task graph chalata hai; wahan `mavenCentral()` aur `useJUnitPlatform()` khud likhna padta hai.

## Practice

1. Khud try karo: coordinate `"org.junit.jupiter:junit-jupiter:5.11.0"` ko `:` par todo aur `artifactId:version` print karo.

:::answer
```java CoordinateParse.java run
public class CoordinateParse {
    public static void main(String[] args) {
        // khud try wala program
        String coordinate = "org.junit.jupiter:junit-jupiter:5.11.0";
        String[] parts = coordinate.split(":");
        System.out.println(parts[1] + ":" + parts[2]);
    }
}
```

```output
junit-jupiter:5.11.0
```

Todne par dusra hissa `junit-jupiter` aur teesra `5.11.0` aaya, isliye `junit-jupiter:5.11.0` print hua.
:::

:::fix
Task: Coordinate parser ka delimiter bug theek karo taaki `spring-boot-starter-web:3.4.1` print ho.
Hint: `split(";")` ki jagah `split(":")` likho.
Why: Coordinate me hisse `:` se jude hain, `;` se nahi. Galat delimiter par ek hi hissa banta hai aur `parts[1]` par error aata hai.
Expected: spring-boot-starter-web:3.4.1
Code:
public class FixCoordinate {
  public static void main(String[] args) {
    String coordinate = "org.springframework.boot:spring-boot-starter-web:3.4.1";
    String[] parts = coordinate.split(";");
    System.out.println(parts[1] + ":" + parts[2]);
  }
}
:::

## Interview Q&A

:::qa
Library ka coordinate kya hota hai?
---
`groupId:artifactId:version` — banane wala, library ka naam, aur version. Tool isi se library laata hai.
:::

:::qa
Wrapper kyun use karte hain?
---
`mvnw` ya `gradlew` project ke saath rehta hai aur pakka tool version khud laata hai. Naye laptop par bhi build ek jaisa chalta hai.
:::

:::qa
`mvn test` jar kyun nahi banata?
---
Maven lifecycle me `test` step `package` se pehle hai. `mvn test` wahi ruk jata hai; jar ke liye `mvn package` chalana padta hai.
:::
