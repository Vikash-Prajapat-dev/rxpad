FROM postgres:16-alpine
RUN apk add --no-cache gnupg
COPY --chmod=755 backup.sh restore.sh /usr/local/bin/
ENTRYPOINT ["backup.sh"]
