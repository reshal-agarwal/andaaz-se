#!/bin/sh
# Lambda entrypoint (AWS Lambda Web Adapter starts this and proxies requests to it).
PATH=$PATH:$LAMBDA_TASK_ROOT/bin PYTHONPATH=$LAMBDA_TASK_ROOT:$PYTHONPATH \
  exec python -m uvicorn app.main:app --host 0.0.0.0 --port "${PORT:-8080}"
