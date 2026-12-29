# syntax=docker/dockerfile:1
# iwilllearn-api: Java 21, Spring Boot 3.4.1. Multi-stage build.

# ---------- Build stage ----------
FROM maven:3.9.9-eclipse-temurin-21 AS build
WORKDIR /workspace

# Dependencies first, so this layer is cached until pom.xml changes.
COPY pom.xml .
RUN mvn -B -q dependency:go-offline

COPY src ./src
RUN mvn -B -q package -DskipTests \
    && cp target/iwilllearn-api-*.jar /workspace/app.jar

# ---------- Runtime stage ----------
FROM eclipse-temurin:21-jdk-noble
WORKDIR /app

# Non-root user; JDK (not JRE) is needed for /api/v1/run Java compilation.
RUN groupadd -r app \
    && useradd -r -g app -d /app -s /usr/sbin/nologin app \
    && chown -R app:app /app

COPY --from=build --chown=app:app /workspace/app.jar /app/app.jar

USER app
EXPOSE 8080

# Override at run time, e.g. JAVA_OPTS="-Xms256m -Xmx512m".
ENV JAVA_OPTS="-XX:MaxRAMPercentage=75.0 -Djava.security.egd=file:/dev/./urandom" \
    SERVER_PORT=8080 \
    SPRING_PROFILES_ACTIVE=prod

HEALTHCHECK --interval=15s --timeout=5s --start-period=40s --retries=3 \
    CMD curl -fsS "http://localhost:${SERVER_PORT:-8080}/actuator/health" | grep -q '"status":"UP"' || exit 1

# `exec` so the JVM is PID 1 and receives SIGTERM for graceful shutdown.
ENTRYPOINT ["sh", "-c", "exec java $JAVA_OPTS -jar /app/app.jar"]
