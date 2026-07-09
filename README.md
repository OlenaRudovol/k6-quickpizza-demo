# k6 QuickPizza Demo

This repository contains a demo k6 performance test for the QuickPizza API.

## Files

- `tests/demo.js` — a simple demo script that hits `https://test.k6.io`.
- `tests/api_performance_demo.js` — the main QuickPizza API performance test.
- `tests/helper.js` — shared helper functions used by `api_performance_demo.js`.

## Run the demo script

```bash
cd /path/to/k6-quickpizza-demo
k6 run tests/demo.js
```

## Run the QuickPizza API performance test

```bash
cd /path/to/k6-quickpizza-demo
k6 run tests/api_performance_demo.js
```

## Optional environment variables

The `api_performance_demo.js` script supports these env vars:

- `BASE_URL` — target base URL (default: `https://quickpizza.grafana.com`)
- `API_TOKEN` — API token for the request headers
- `VUS` — number of virtual users for constant load
- `DURATION` — test duration for constant load, e.g. `30s`, `2m`
- `CUSTOM_NAME` — custom pizza name
- `EXCLUDED_TOOLS` — comma-separated tools to exclude (example: `Pizza cutter,Knife`)
- `MAX_CALORIES_PER_SLICE` — maximum calories per slice
- `MAX_NUMBER_OF_TOPPINGS` — maximum number of toppings
- `MIN_NUMBER_OF_TOPPINGS` — minimum number of toppings
- `MUST_BE_VEGETARIAN` — `true` or `false`
- `EXCLUDED_INGREDIENTS` — comma-separated excluded ingredients (example: `olives,pepperoni`)

Example constant-load run (resolved profile):

```bash
BASE_URL="https://quickpizza.grafana.com" \
API_TOKEN="abcdef0123456789" \
VUS=20 \
DURATION=30s \
k6 run tests/api_performance_demo.js
```

Example stage-run (default staged profile):

```bash
k6 run tests/api_performance_demo.js
```

## Run in k6 Cloud

k6 can also run tests in k6 Cloud (Grafana Cloud). This uploads the script and runs it in the cloud; results and rich metrics are available in the k6 Cloud / Grafana UI.

Login (interactive):
```bash
k6 login cloud
```

Or set a cloud token in the environment:
```bash
export K6_CLOUD_TOKEN="YOUR_TOKEN"
```

Run the script in k6 Cloud:
```bash
BASE_URL="https://quickpizza.grafana.com" \
API_TOKEN="abcdef0123456789" \
k6 cloud tests/api_performance_demo.js
```

Note: running in k6 Cloud requires a k6 Cloud (Grafana Cloud) account or token.
