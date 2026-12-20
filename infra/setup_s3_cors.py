"""Backwards-compatible wrapper that runs full AWS resource provisioning."""

from setup_aws_resources import main

if __name__ == "__main__":
    raise SystemExit(main())
