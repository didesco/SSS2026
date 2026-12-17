FROM python:3.12-slim

WORKDIR /app

RUN apt-get update && apt-get install -y --no-install-recommends git && rm -rf /var/lib/apt/lists/*
RUN git clone -b main https://github.com/didesco/SSS2026.git /repo && \
    cp -r "$(dirname "$(find /repo -name "requirements.txt" | head -n 1)")"/* /app/ && \
    rm -rf /repo

RUN pip install --no-cache-dir -r requirements.txt fastapi uvicorn

EXPOSE 8000
CMD ["uvicorn", "main:app", "--host", "0.0.0.0", "--port", "8000"]
