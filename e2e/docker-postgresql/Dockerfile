ARG RPC_VERSION="49.0.0"
ARG GITLAB_E2E_TOKEN=""
ARG CI_DEPENDENCY_PROXY_GROUP_IMAGE_PREFIX=""

FROM ${CI_DEPENDENCY_PROXY_GROUP_IMAGE_PREFIX}${CI_DEPENDENCY_PROXY_GROUP_IMAGE_PREFIX:+/}bitnami/postgresql:16-debian-12

ARG RPC_VERSION
ARG GITLAB_E2E_TOKEN

COPY --chown=1001:1001 --chmod=777 1-init.sql 3-init.sql /docker-entrypoint-initdb.d/

RUN cd /docker-entrypoint-initdb.d && \
    if [ -n "${GITLAB_E2E_TOKEN}" ]; then \
        wget --header="Authorization: Bearer ${GITLAB_E2E_TOKEN}" -O 2-init.sql https://gitlab.ics.muni.cz/perun/perun-idm/perun/-/raw/v${RPC_VERSION}/perun-db/postgres.sql; \
    else \
        wget -O 2-init.sql https://gitlab.ics.muni.cz/perun/perun-idm/perun/-/raw/v${RPC_VERSION}/perun-db/postgres.sql; \
    fi && \
    chmod 777 2-init.sql && \
    chown 1001:1001 2-init.sql
