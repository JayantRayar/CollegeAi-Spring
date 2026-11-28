# ==============================================================================
# Stage 1: Build the Spring Boot application using Maven and Eclipse Temurin JDK 17
# ==============================================================================
FROM maven:3.9-eclipse-temurin-17-alpine AS builder

WORKDIR /build

# Copy only pom.xml first to leverage Docker layer caching for dependencies
COPY pom.xml .

# Download dependencies offline to accelerate subsequent builds
RUN mvn dependency:go-offline -B || true

# Copy application source code
COPY src ./src

# Package application JAR without running tests
RUN mvn clean package -DskipTests --no-transfer-progress

# ==============================================================================
# Stage 2: Minimal, production-ready JRE runtime optimized for Render 512 MB RAM
# ==============================================================================
FROM eclipse-temurin:17-jre-alpine AS runner

# Create dedicated non-root user and group for security
RUN addgroup -S appgroup && adduser -S appuser -G appgroup

WORKDIR /app

# Copy the built fat JAR from the builder stage with non-root ownership
COPY --from=builder --chown=appuser:appgroup /build/target/*.jar app.jar

# Switch to non-root user
USER appuser:appgroup

# Render assigns a dynamic port via the PORT environment variable (defaults to 8080)
ENV PORT=8080

# JVM Memory and Performance Tuning for Render Free 512 MB RAM instance:
# - -XX:+UseContainerSupport: Detects container cgroup memory limits
# - -XX:+UseSerialGC: Minimizes GC memory footprint & CPU overhead on single-core/constrained hosts
# - -Xms128m -Xmx256m: Restricts maximum heap to 256 MB (50% of 512 MB), leaving 256 MB for Metaspace/Native/OS
# - -XX:MaxMetaspaceSize=128m: Bounds Metaspace class-loading memory
# - -XX:ReservedCodeCacheSize=64m: Bounds JIT code cache
# - -Xss512k: Halves per-thread stack size to reduce thread memory consumption
# - -XX:+ExitOnOutOfMemoryError: Fail fast on OOM so the container orchestrator restarts cleanly
ENV JAVA_OPTS="-XX:+UseContainerSupport \
               -XX:+UseSerialGC \
               -Xms128m \
               -Xmx256m \
               -XX:MaxMetaspaceSize=128m \
               -XX:ReservedCodeCacheSize=64m \
               -Xss512k \
               -XX:+ExitOnOutOfMemoryError"

# Expose default port (documentary purposes; Render uses dynamic $PORT)
EXPOSE 8080

# Execute Spring Boot using exec to allow POSIX signals (SIGTERM) to reach Java directly
ENTRYPOINT ["sh", "-c", "exec java $JAVA_OPTS -Dserver.port=${PORT:-8080} -jar app.jar"]
