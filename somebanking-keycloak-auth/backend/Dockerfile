FROM python:3.12-slim
WORKDIR /app
RUN apt-get update && apt-get install -y --no-install-recommends git && rm -rf /var/lib/apt/lists/*
RUN git clone --branch develop --single-branch https://github.com/mmenapace/SomeBankingApp.git /repo && \
    cp -r /repo/backend/* /app/ && \
    rm -rf /repo
RUN pip install --no-cache-dir -r requirements.txt
EXPOSE 8000
CMD ["uvicorn", "main:app", "--host", "0.0.0.0", "--port", "8000"]