import http from "k6/http";
import { check, sleep } from "k6";
import {
    buildRequestHeaders,
    getExpectedTools,
    parseJsonOrNull,
    validateSetupConfig,
    ensureHomeIsReachable,
    requestPizza,
    runPizzaChecks,
} from "./helper.js";

// Starter k6 script structure:
// - init context (top-level constants/options): parsed once per worker.
// - setup(): runs once before load starts, returns shared data.
// - default(): runs for every VU iteration and simulates user behavior.

// Base URL can be overridden for other environments, but defaults to QuickPizza.
const BASE_URL = __ENV.BASE_URL || "https://quickpizza.grafana.com";
const API_TOKEN = __ENV.API_TOKEN || "abcdef0123456789";
const AVAILABLE_TOOLS = ["Pizza cutter", "Scissors", "Knife"];
const STAGED_PROFILE = [
    { duration: "10s", target: 100 },
    { duration: "30s", target: 300 },
    { duration: "15s", target: 200 },
    { duration: "10s", target: 0 },
];

const RESOLVED_PROFILE = (() => {
    // To run constant load, provide both env vars:
    // - VUS as positive integer (example: 20)
    // - DURATION with k6 unit (examples: 30s, 2m, 1h)
    const vus = Number(__ENV.VUS || "");
    const duration = __ENV.DURATION;

    if (Number.isInteger(vus) && vus > 0 && duration) {
        return {
            execution: { vus, duration },
            label: `vus=${vus},duration=${duration}`,
        };
    }

    return {
        execution: { stages: STAGED_PROFILE },
        label: `stages=${STAGED_PROFILE.map((stage) => `${stage.duration}-${stage.target}`).join(",")}`,
    };
})();

// A nice run title that includes the resolved load profile for easy grouping in Grafana dashboards.
const RUN_TITLE = `quickpizza-api | ${RESOLVED_PROFILE.label}`;

// Request payload contract for the pizza generator API.
// You can override these through env vars without changing code.
const PIZZA_PAYLOAD = {
    customName: __ENV.CUSTOM_NAME || "MyCustomPizza",
    excludedTools: __ENV.EXCLUDED_TOOLS
        ? __ENV.EXCLUDED_TOOLS.split(",").map((item) => item.trim()).filter(Boolean)
        : ["Pizza cutter", "Scissors"],
    maxCaloriesPerSlice: Number(__ENV.MAX_CALORIES_PER_SLICE || 500),
    maxNumberOfToppings: Number(__ENV.MAX_NUMBER_OF_TOPPINGS || 5),
    minNumberOfToppings: Number(__ENV.MIN_NUMBER_OF_TOPPINGS || 2),
    mustBeVegetarian: String(__ENV.MUST_BE_VEGETARIAN || "true").toLowerCase() === "true",
    excludedIngredients: __ENV.EXCLUDED_INGREDIENTS
        ? __ENV.EXCLUDED_INGREDIENTS.split(",").map((item) => item.trim()).filter(Boolean)
        : [],
};

export const options = {
    // If both VUS and DURATION are provided, run a constant load profile.
    // Otherwise, use the staged baseline profile.
    ...RESOLVED_PROFILE.execution,
    thresholds: {
        // Basic reliability SLO.
        http_req_failed: ["rate<0.01"],
        // Overall latency guardrail.
        http_req_duration: ["p(95)<1200"],
        // Stricter latency target for the endpoint under test.
        "http_req_duration{endpoint:pizza}": ["p(95)<800"],
    },
    // k6 Cloud run title shown in Grafana. Reuse the same RUN_TITLE to group runs.
    ext: {
        loadimpact: {
            name: RUN_TITLE,
        },
    },
    tags: {
        run_title: RUN_TITLE,
        load_profile: RESOLVED_PROFILE.label,
    },
};

export function setup() {
    // setup() is for one-time preflight and shared data creation.
    const expectedTools = getExpectedTools(AVAILABLE_TOOLS, PIZZA_PAYLOAD.excludedTools);
    validateSetupConfig(AVAILABLE_TOOLS, PIZZA_PAYLOAD.excludedTools);

    // One-time connectivity check before starting the load stages.
    ensureHomeIsReachable(BASE_URL, http);

    return {
        expectedTools,
        headers: buildRequestHeaders(API_TOKEN),
    };
}

export default function (data) {
    // default() is one synthetic user iteration.
    const requestHeaders = data && data.headers ? data.headers : buildRequestHeaders(API_TOKEN);
    const expectedTools = data && Array.isArray(data.expectedTools)
        ? data.expectedTools
        : getExpectedTools(AVAILABLE_TOOLS, PIZZA_PAYLOAD.excludedTools);

    // Step 1: Hit the home page to represent a user landing on the site.
    const home = http.get(`${BASE_URL}/`, { tags: { endpoint: "home" } });

    // Validate basic availability for the landing page.
    check(home, {
        "home status is 200": (r) => r.status === 200,
    });

    // Step 2: Call the API used by the "Pizza, Please" interaction.
    const response = requestPizza(BASE_URL, PIZZA_PAYLOAD, requestHeaders, http);
    const body = parseJsonOrNull(response);
    runPizzaChecks(response, body, expectedTools, PIZZA_PAYLOAD);

    // Lightweight think time keeps request pacing closer to user behavior.
    sleep(1);
}