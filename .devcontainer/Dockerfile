FROM localhost/devtools-image:trixie-amd64

SHELL ["/bin/bash", "-o", "pipefail", "-c"]

USER root
RUN apt-get update \
    && apt-get install -y --no-install-recommends python3-venv sqlite3 \
    && rm -rf /var/lib/apt/lists/*

USER atlas
