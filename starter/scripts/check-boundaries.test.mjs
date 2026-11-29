// @vitest-environment node
import { expect, it } from "vitest";
import { checkFile } from "./check-boundaries.mjs";

it.each([
	["routes.ts", 'import { view } from "./routes/orders/lib/view"'],
	["routes/orders/lib/state.ts", 'import * as bound from "zustand"'],
	[
		"lib/orders/feature.ts",
		'import { state } from "~/lib/preferences/settings.store"',
	],
	[
		"lib/ui/button.tsx",
		'export { page } from "../../routes/orders/orders.page"',
	],
	["lib/ui/view.tsx", 'import { useQuery } from "@tanstack/react-query"'],
	[
		"routes/orders/lib/list/parts/view.tsx",
		'export { open } from "../../../../stock/stock.store"',
	],
	["routes/orders/orders.page.tsx", 'import { service } from "../../services"'],
	["lib/orders/queries.ts", 'import type { Item } from "./item.service"'],
	["routes/orders/orders.store.ts", 'import { create as make } from "zustand"'],
	[
		"routes/orders/lib/cart.slice.ts",
		'import type { Other } from "./other.slice"',
	],
	[
		"routes/orders/orders.store.ts",
		'import type { QueryClient } from "@tanstack/react-query"',
	],
	[
		"routes/orders/orders.store.ts",
		"type State = { trigger: HTMLButtonElement }",
	],
	["lib/orders/feature.ts", "window.localStorage.getItem('orders')"],
	["lib/ui/view.tsx", "window.matchMedia('print')"],
	[
		"routes/orders/orders.route.ts",
		'import { route } from "@react-router/dev/routes"',
	],
])("rejects an invalid boundary in %s", (file, code) => {
	expect(checkFile(file, code, true).length).toBeGreaterThan(0);
});

it.each([
	[
		"routes/orders/lib/list/view.tsx",
		'import { open } from "../../orders.store"',
	],
	[
		"routes/orders/orders.page.tsx",
		'import type { Route } from "./+types/orders.route"',
	],
	[
		"services.ts",
		'import { createService } from "./lib/orders/orders.service"',
	],
	[
		"lib/preferences/viewer-storage.ts",
		"window.localStorage.getItem('settings')",
	],
	["lib/ui/media-query.ts", "window.matchMedia('print')"],
	["routes.ts", 'import { orders } from "./routes/orders/orders.route"'],
	["routes.ts", 'import { shop } from "./routes/shop/routes"'],
	["routes.ts", 'import { route } from "@react-router/dev/routes"'],
])("accepts the documented owner in %s", (file, code) => {
	expect(checkFile(file, code, true)).toEqual([]);
});
