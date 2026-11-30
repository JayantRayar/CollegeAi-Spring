# ==============================================================================
# Stage 1: Build the Spring Boot application using Maven and Eclipse Temurin JDK 17
# ==============================================================================
FROM maven:3.9-eclipse-temurin-17-alpine AS builder

WORKDIR /build

# Configure Maven HTTP Wagon: disable keep-alive pooling to prevent handshake/socket termination
# drops from Google Cloud Storage mirror, and enable up to 5 retries on transient network disconnects
ENV MAVEN_OPTS="-Dmaven.wagon.http.pool=false -Dmaven.wagon.http.retryHandler.count=5 -Dmaven.wagon.http.retryHandler.requestSentRetryEnabled=true"

# Copy Maven settings configured with Google Maven Central mirror to prevent HTTP 429 rate limits
COPY settings.xml /root/.m2/settings.xml
COPY settings.xml .
COPY pom.xml .

# Download dependencies with bounded retries and fail-fast error handling using Google mirror
RUN set -e; \
    max_retries=3; \
    count=0; \
    until [ "$count" -ge "$max_retries" ]; do \
        mvn dependency:resolve -B -s settings.xml \
            -Dmaven.wagon.http.retryHandler.count=3 \
            -Dmaven.wagon.http.retryHandler.requestSentRetryEnabled=true \
            --no-transfer-progress && break; \
        count=$((count + 1)); \
        if [ "$count" -lt "$max_retries" ]; then \
            echo "Dependency resolution attempt $count failed. Retrying in 5s..." >&2; \
            sleep 5; \
        fi; \
    done; \
    if [ "$count" -ge "$max_retries" ]; then \
        echo "Failed to resolve dependencies after $max_retries attempts." >&2; \
        exit 1; \
    fi

# Copy application source code
COPY src ./src

# Package application JAR without running tests, with bounded retries and fail-fast error handling
RUN set -e; \
    max_retries=3; \
    count=0; \
    until [ "$count" -ge "$max_retries" ]; do \
        mvn clean package -DskipTests -B -s settings.xml \
            -Dmaven.wagon.http.retryHandler.count=3 \
            -Dmaven.wagon.http.retryHandler.requestSentRetryEnabled=true \
            --no-transfer-progress && break; \
        count=$((count + 1)); \
        if [ "$count" -lt "$max_retries" ]; then \
            echo "Build attempt $count failed. Retrying in 5s..." >&2; \
            sleep 5; \
        fi; \
    done; \
    if [ "$count" -ge "$max_retries" ]; then \
        echo "Maven build failed after $max_retries attempts." >&2; \
        exit 1; \
    fi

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
               -XX:TieredStopAtLevel=1 \
               -Xms128m \
               -Xmx256m \
               -XX:MaxMetaspaceSize=128m \
               -XX:ReservedCodeCacheSize=48m \
               -Xss512k \
               -Djava.security.egd=file:/dev/urandom \
               -XX:+ExitOnOutOfMemoryError"

# Expose default port (documentary purposes; Render uses dynamic $PORT)
EXPOSE 8080

# Execute Spring Boot using exec to allow POSIX signals (SIGTERM) to reach Java directly
ENTRYPOINT ["sh", "-c", "exec java $JAVA_OPTS -Dserver.port=${PORT:-8080} -jar app.jar"]
