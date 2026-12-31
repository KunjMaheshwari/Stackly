FROM eclipse-temurin:21-jdk-jammy

ENV MAVEN_VERSION=3.9.9 \
    GRADLE_VERSION=8.12 \
    DEBIAN_FRONTEND=noninteractive

RUN apt-get update && apt-get install -y --no-install-recommends \
    curl \
    unzip \
    ca-certificates \
    && rm -rf /var/lib/apt/lists/*

# Install Apache Maven
RUN curl -fsSL https://archive.apache.org/dist/maven/maven-3/${MAVEN_VERSION}/binaries/apache-maven-${MAVEN_VERSION}-bin.tar.gz \
    | tar -xz -C /opt \
    && ln -s /opt/apache-maven-${MAVEN_VERSION}/bin/mvn /usr/local/bin/mvn

# Install Gradle
RUN curl -fsSL https://services.gradle.org/distributions/gradle-${GRADLE_VERSION}-bin.zip -o /tmp/gradle.zip \
    && unzip -q /tmp/gradle.zip -d /opt \
    && rm /tmp/gradle.zip \
    && ln -s /opt/gradle-${GRADLE_VERSION}/bin/gradle /usr/local/bin/gradle

# Create non-root runner user
RUN groupadd -g 1001 runner && useradd -m -u 1001 -g runner -s /bin/sh runner \
    && mkdir -p /workspace /home/runner/.m2 /home/runner/.gradle \
    && chown -R runner:runner /workspace /home/runner

USER runner
WORKDIR /workspace

CMD ["/bin/sh"]
