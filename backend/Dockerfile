# Multi-stage Docker build for RAILGUARD 2.0 Spring Boot Backend (Render Free Tier)
FROM maven:3.9.9-eclipse-temurin-21 AS build
WORKDIR /app

COPY settings.xml .
COPY pom.xml .

# Resolve dependencies using Google Maven Central mirror with bounded retries and exponential backoff
RUN set -e; \
    delay=2; \
    for attempt in 1 2 3 4; do \
        if mvn -s settings.xml dependency:go-offline -B; then \
            break; \
        fi; \
        if [ "$attempt" -eq 4 ]; then \
            echo "Maven dependency resolution failed after 4 attempts"; \
            exit 1; \
        fi; \
        echo "Attempt $attempt failed; retrying in ${delay}s..."; \
        sleep "$delay"; \
        delay=$((delay * 2)); \
    done

COPY src ./src
RUN mvn -s settings.xml clean package -DskipTests -B

FROM eclipse-temurin:21-jre-alpine
WORKDIR /app
RUN mkdir -p /app/data
COPY --from=build /app/target/railguard-backend-2.0.0.jar app.jar
EXPOSE 8081
ENTRYPOINT ["sh", "-c", "java -Xmx384m -Dserver.port=${PORT:-8081} -jar app.jar"]
