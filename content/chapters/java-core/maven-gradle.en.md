---
title: "Maven and Gradle"
slug: maven-gradle
section: java-core
description: "Build tools read committed config files (pom.xml or build.gradle) to resolve coordinates, compile code, and run tests reproducibly."
tags: ["maven", "gradle", "build"]
code: none
template: concept
interview:
  prompt: "A fresh machine cannot resolve dependencies, mvn test produces no jar, and Gradle silently skips JUnit 5 tests. In 90 seconds: explain coordinates, scopes, wrappers and each tool's build model."
  junior: "Dependencies download from internet automatically, fresh machine just needs internet. mvn test should make jar because tests passed. Gradle skips tests because test code has no main method."
  senior: "Both tools read committed config, pom.xml or build.gradle, and resolve dependencies by groupId, artifactId and version, with scope separating compile from test-only libraries. The wrapper, mvnw or gradlew, pins the tool version so a fresh machine builds identically. Maven runs a fixed lifecycle: mvn test stops before packaging, mvn package makes the jar. Gradle runs a task graph, more flexible but easier to misconfigure: it needs mavenCentral declared, having no default repository, and useJUnitPlatform, or JUnit 5 tests silently skip while the build stays green."
---

## Why it matters

In a real project there is not one file. Dozens of libraries are needed, and every library also has its own libraries. Downloading jar files by hand and running breaks on a new laptop. A build tool handles this work: it brings libraries, compiles code, runs tests, the same way every time.

### First, these 3 things

- A library is ready code written by others that we use in our program.
- Compile means making Java code ready to run.
- A jar is Java's packed file in which compiled code stays.

## Definition

Maven and Gradle are two build tools of Java. Build means compiling code, running tests, and making the ready file. Both read a config file: Maven's `pom.xml`, Gradle's `build.gradle`. In the config file it is written which library is needed and which version. Version means the numbered form of a library, like `3.4.1`.

## How it works

Every library has a coordinate: `groupId:artifactId:version`. `groupId` is the maker's name, `artifactId` is the library's name, and `version` is its number. The program below breaks this same coordinate and shows it. In a real project this coordinate is written in `pom.xml` or `build.gradle`, and the tool brings it from a store on the internet. That store is called a repository, like Maven Central.

Scope tells when a library is needed. Scope means range. A library with `<scope>test</scope>` will run only in tests; it will not go into the real program. JUnit is such a library. A library without scope stays in both compile and run.

A wrapper is a small script: `mvnw` for Maven, `gradlew` for Gradle. It stays with the project and brings the fixed version of the tool itself. Even if Maven is not installed on a new laptop, `./mvnw test` will run, and everyone will have the same version.

Maven's lifecycle is fixed: `compile`, then `test`, then `package`. Lifecycle means the fixed order of steps. `mvn test` goes only up to test; it does not make a jar. If a jar is needed, run `mvn package`. Gradle runs a task graph: work is divided into small tasks and they depend on each other. Gradle is fast and flexible, but a mistake is also easy. In Gradle the repository has to be written yourself, like `mavenCentral()`, otherwise the library will not be found at all. And for JUnit 5, `useJUnitPlatform()` has to be written, otherwise tests will silently skip and the build will look green.

The difference at a glance:

| Point | Maven | Gradle |
|---|---|---|
| Config file | `pom.xml` | `build.gradle` |
| Order of work | Fixed lifecycle: `compile`, then `test`, then `package` | Task graph: small tasks depend on each other |
| When the jar is made | On `mvn package`, not on `mvn test` | On running the packaging task |
| Repository | Maven Central is got by default | `mavenCentral()` has to be written yourself, otherwise the library will not be found |
| Wrapper | `mvnw` | `gradlew` |

:::check
Q: What is used to run the same build tool version on everyone's laptop without installing?
- [x] The wrapper, like `mvnw` or `gradlew`
- [ ] Sending jar files by hand
- [ ] Deleting `pom.xml`
Why: The wrapper stays with the project and brings the fixed version itself.
:::

## Example

Now look at the small program. It breaks one coordinate and prints its three parts. In a real build, this same coordinate is written in the config file.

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

What each line means:

- `String coordinate = "org.springframework.boot:spring-boot-starter-web:3.4.1";` — this is the full coordinate of one library.
- `String[] parts = coordinate.split(":");` — on breaking at `:`, three parts were made.
- `System.out.println(parts[0]);` — the first part is `groupId`: `org.springframework.boot` was printed.
- `System.out.println(parts[1]);` — the second part is `artifactId`: `spring-boot-starter-web` was printed.
- `System.out.println(parts[2]);` — the third part is `version`: `3.4.1` was printed.

:::check
Q: What does `<scope>test</scope>` mean in Maven?
- [x] The library will run only in tests; it will not go into the real program
- [ ] The library will download twice
- [ ] Tests will skip
Why: A test-scope library, like JUnit, stays only in test compile and test run.
:::

## Common mistakes

- Downloading jar files by hand and keeping them in the project. The build will break on a new laptop.
- Expecting a jar from `mvn test`. For a jar, run `mvn package`.
- Forgetting `mavenCentral()` in Gradle. The library will not be found at all.
- Forgetting `useJUnitPlatform()` in Gradle. JUnit 5 tests will skip and the build will look green.
- Using your laptop's Maven in place of the wrapper. Everyone's versions will become different.

## Summary

- Maven builds by reading `pom.xml` and Gradle by reading `build.gradle`.
- A library's coordinate is `groupId:artifactId:version`.
- A test-scope library stays only in tests.
- The wrapper (`mvnw`, `gradlew`) keeps the same tool version with everyone.
- Maven's lifecycle is fixed: `mvn package` makes the jar. Gradle runs a task graph; there `mavenCentral()` and `useJUnitPlatform()` have to be written yourself.

## Practice

1. Try it yourself: break the coordinate `"org.junit.jupiter:junit-jupiter:5.11.0"` at `:` and print `artifactId:version`.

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

On breaking, the second part came `junit-jupiter` and the third `5.11.0`, so `junit-jupiter:5.11.0` was printed.
:::

:::fix
Task: Fix the delimiter bug of the coordinate parser so `spring-boot-starter-web:3.4.1` is printed.
Hint: Write `split(":")` in place of `split(";")`.
Why: In a coordinate the parts are joined by `:`, not `;`. On the wrong delimiter only one part is made and an error comes at `parts[1]`.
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
What is a library's coordinate?
---
`groupId:artifactId:version` — the maker, the library's name, and the version. The tool brings the library from this.
:::

:::qa
Why is the wrapper used?
---
`mvnw` or `gradlew` stays with the project and brings the fixed tool version itself. On a new laptop also the build runs the same.
:::

:::qa
Why does `mvn test` not make a jar?
---
In the Maven lifecycle, the `test` step is before `package`. `mvn test` stops there; for a jar, `mvn package` has to be run.
:::
