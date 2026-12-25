# Multi-stage Docker build for RAILGUARD 2.0 Spring Boot Backend (Render Free Tier)
FROM maven:3.9.9-eclipse-temurin-21 AS build
WORKDIR /app
COPY pom.xml .
RUN mvn dependency:go-offline -B
COPY src ./src
RUN mvn clean package -DskipTests -B

FROM eclipse-temurin:21-jre-alpine
WORKDIR /app
RUN mkdir -p /app/data
COPY --from=build /app/target/railguard-backend-2.0.0.jar app.jar
EXPOSE 8081
ENTRYPOINT ["sh", "-c", "java -Xmx384m -Dserver.port=${PORT:-8081} -jar app.jar"]
