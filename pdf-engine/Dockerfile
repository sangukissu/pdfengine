# Production Multi-Stage Image for Cloudflare Containers (standard-2: 1 vCPU, 6 GiB RAM)
# Bundles: Python 3.12 + FastAPI + PyMuPDF + pikepdf + Typst 0.15.1 + veraPDF v1.30.4 + Unicode/CJK Fonts

FROM verapdf/rest:v1.30.4 AS verapdf_base

FROM python:3.12-slim-bookworm

ENV DEBIAN_FRONTEND=noninteractive \
    PYTHONUNBUFFERED=1 \
    TYPST_VERSION=0.15.1 \
    TYPST_BIN=/usr/local/bin/typst \
    TESSDATA_PREFIX=/usr/share/tessdata \
    VERAPDF_REST_URL=http://127.0.0.1:8081 \
    JAVA_OPTS="-Xms256m -Xmx1536m -XX:+UseSerialGC"

# 1. Install OpenJDK 17 headless JRE + accessible Unicode/CJK font stack + curl/xz
RUN apt-get update && apt-get install -y --no-install-recommends \
      curl \
      xz-utils \
      ca-certificates \
      openjdk-17-jre-headless \
      fontconfig \
      fonts-noto-core \
      fonts-noto-cjk \
      fonts-dejavu-core \
      fonts-liberation \
      fonts-inter \
    && fc-cache -fv \
    && rm -rf /var/lib/apt/lists/*

# English data for PyMuPDF's built-in local OCR. Pin the same model used in qualification.
RUN mkdir -p "$TESSDATA_PREFIX" \
    && curl -fsSL https://raw.githubusercontent.com/tesseract-ocr/tessdata_fast/4.1.0/eng.traineddata \
      -o "$TESSDATA_PREFIX/eng.traineddata" \
    && echo "7d4322bd2a7749724879683fc3912cb542f19906c83bcc1a52132556427170b2  $TESSDATA_PREFIX/eng.traineddata" | sha256sum -c -

# 2. Install Typst 0.15.1 static Linux binary and verify CJK font discovery
RUN curl -fsSL "https://github.com/typst/typst/releases/download/v${TYPST_VERSION}/typst-x86_64-unknown-linux-musl.tar.xz" \
      -o /tmp/typst.tar.xz \
    && tar -xJf /tmp/typst.tar.xz -C /tmp \
    && mv /tmp/typst-x86_64-unknown-linux-musl/typst /usr/local/bin/typst \
    && chmod +x /usr/local/bin/typst \
    && rm -rf /tmp/typst* \
    && /usr/local/bin/typst --version \
    && /usr/local/bin/typst fonts | grep -q "Noto Sans CJK SC"

# 3. Copy veraPDF v1.30.4 REST jar & config from official image
COPY --from=verapdf_base /opt/verapdf-rest /opt/verapdf-rest
RUN test -f /opt/verapdf-rest/verapdf-rest.jar

WORKDIR /app

# 4. Install Python dependencies
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

# 5. Copy FastAPI PDF engine + entrypoint
COPY app ./app
COPY start.sh ./start.sh
RUN chmod +x ./start.sh

EXPOSE 8080

CMD ["./start.sh"]
