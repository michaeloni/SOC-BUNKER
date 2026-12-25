# The converter's machine: Ubuntu with ffmpeg (clips), libvips (photos, iPhone HEIC included) and Node.
# Cloudflare builds this when the converter is deployed (see converter/README.md).
FROM ubuntu:26.04
RUN apt-get update \
 && apt-get install -y --no-install-recommends ffmpeg libvips-tools libheif-plugin-libde265 nodejs \
 && rm -rf /var/lib/apt/lists/*
RUN useradd --system --create-home --home-dir /work converter
WORKDIR /app
COPY server.mjs recipes.mjs ./
# Refuse the picture formats that have a history of security holes; ours are JPG, PNG, WebP and HEIC.
ENV NODE_ENV=production WORK_DIR=/work VIPS_BLOCK_UNTRUSTED=1
USER converter
EXPOSE 8080
CMD ["node", "server.mjs"]
