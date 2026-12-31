FROM mcr.microsoft.com/playwright/java:v1.49.0-jammy

ENV DEBIAN_FRONTEND=noninteractive

# Verify OpenJDK 21 & Maven (pre-installed in mcr.microsoft.com/playwright/java), create non-root runner user
RUN java -version && mvn -v \
    && groupadd -g 1001 runner && useradd -m -u 1001 -g runner -s /bin/sh runner \
    && mkdir -p /workspace /home/runner/.m2 /home/runner/.cache \
    && chown -R runner:runner /workspace /home/runner

ENV PLAYWRIGHT_BROWSERS_PATH=/ms-playwright

USER runner
WORKDIR /workspace

CMD ["/bin/sh"]
