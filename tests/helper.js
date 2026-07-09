import { check } from "k6";

// Shared constants and helper functions for the k6 performance test scenario.

export function buildRequestHeaders(apiToken) {
    return {
        "Content-Type": "application/json",
        // Public QuickPizza endpoint expects token auth for API calls.
        Authorization: `token ${apiToken}`,
    };
}

export function getExpectedTools(availableTools, excludedTools) {
    return availableTools.filter((tool) => !excludedTools.includes(tool));
}

export function parseJsonOrNull(response) {
    // Keep checks readable even when backend returns non-JSON error responses.
    try {
        return response.json();
    } catch (_e) {
        return null;
    }
}

export function extractSelectedTool(body) {
    if (body && body.pizza && typeof body.pizza.tool === "string") {
        return body.pizza.tool;
    }
    if (body && typeof body.tool === "string") {
        return body.tool;
    }
    return null;
}

export function validateSetupConfig(availableTools, excludedTools) {
    // Fail fast on invalid test inputs before generating load.
    const unknownExcludedTools = excludedTools.filter(
        (tool) => !availableTools.includes(tool)
    );
    if (unknownExcludedTools.length > 0) {
        throw new Error(
            `Unsupported excludedTools values: ${unknownExcludedTools.join(", ")}`
        );
    }

    if (availableTools.length === excludedTools.length) {
        throw new Error("excludedTools removes all available tools.");
    }
}

export function ensureHomeIsReachable(baseUrl, http) {
    const response = http.get(`${baseUrl}/`, { tags: { endpoint: "setup_home" } });
    if (response.status !== 200) {
        throw new Error(`Setup failed: home endpoint returned ${response.status}`);
    }
}

export function requestPizza(baseUrl, payload, headers, http) {
    return http.post(`${baseUrl}/api/pizza`, JSON.stringify(payload), {
        tags: { endpoint: "pizza" },
        headers,
    });
}

export function runPizzaChecks(response, body, expectedTools, payload) {
    const selectedTool = extractSelectedTool(body);

    // Validate only values that are deterministic and contract-based.
    check(response, {
        "pizza status is 200": (r) => r.status === 200,
        "pizza response is json": () => body !== null,
        // Response contract: pizza.name should match requested customName.
        "pizza name matches customName":
            () => body && body.pizza && body.pizza.name === payload.customName,
        // Response contract: calories should be below requested maxCaloriesPerSlice.
        "pizza calories respect maxCaloriesPerSlice": () =>
            body &&
            typeof body.calories === "number" &&
            body.calories <= payload.maxCaloriesPerSlice,
        // Response contract: vegetarian flag should match mustBeVegetarian.
        "pizza vegetarian flag matches mustBeVegetarian": () =>
            body &&
            typeof body.vegetarian === "boolean" &&
            body.vegetarian === payload.mustBeVegetarian,
        // Tool contract:
        // expected tools = setup tools - excludedTools from payload.
        // returned tool should be one of those expected tools.
        "selected tool is in expected tool set": () =>
            selectedTool !== null && expectedTools.includes(selectedTool),
        // If only one tool remains after exclusion, it must be selected.
        "single remaining tool is selected": () =>
            expectedTools.length !== 1 || selectedTool === expectedTools[0],
    });
}