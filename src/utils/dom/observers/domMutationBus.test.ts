import { afterEach, beforeAll, describe, expect, test } from "vitest";

/** The subset of a MutationRecord the bus reads off a child-list mutation. */
type TestMutationRecord = {
	addedNodes?: unknown[];
	removedNodes?: unknown[];
	type: string;
};

/**
 * The bus needs two platform globals Node does not have: a MutationObserver it constructs when the
 * module loads, and a document.body for that observer to watch. The class below stands in for the
 * first and keeps the callback it was constructed with, so a test can hand the bus a mutation record
 * directly instead of waiting on a real DOM to produce one - the same `Object.defineProperty` global
 * shim the content-script unit tests use for `document`.
 */
class TestMutationObserver {
	public static readonly instances: TestMutationObserver[] = [];
	public readonly callback: (records: TestMutationRecord[]) => void;
	/** How often the bus disconnected this observer - the refcount tests assert on this. */
	public disconnectCalls = 0;
	/** Every root this observer was asked to observe, in construction order. */
	public readonly observedRoots: unknown[] = [];
	constructor(callback: (records: TestMutationRecord[]) => void) {
		this.callback = callback;
		TestMutationObserver.instances.push(this);
	}
	public disconnect(): void {
		this.disconnectCalls += 1;
	}
	public observe(root: unknown, _options?: unknown): void {
		this.observedRoots.push(root);
	}
}

Object.defineProperty(globalThis, "MutationObserver", {
	configurable: true,
	value: TestMutationObserver
});
Object.defineProperty(globalThis, "document", {
	configurable: true,
	value: { body: {} }
});

describe("domMutationBus", () => {
	let subscribe: typeof import("./domMutationBus").subscribeToDomMutations;
	const unsubscribes: Array<() => void> = [];

	/** Feeds one child-list mutation through the observer the shared bus was built with. */
	const dispatch = (records: TestMutationRecord[]): void => {
		const { instances } = TestMutationObserver;
		const [sharedObserver] = instances;
		sharedObserver.callback(records);
	};
	const childList = (removed: Element[], added: Element[]): TestMutationRecord => ({
		addedNodes: added,
		removedNodes: removed,
		type: "childList"
	});
	const node = (matches: boolean): Element =>
		({ matches: () => matches, nodeType: 1 }) as unknown as Element;

	beforeAll(async () => {
		// Imported after the globals above are in place: the module builds its observer on load.
		subscribe = (await import("./domMutationBus")).subscribeToDomMutations;
	});

	afterEach(() => {
		for (const unsubscribe of unsubscribes.splice(0)) unsubscribe();
	});

	/** Without this the removed-only assertions below would also pass on a dead dispatcher. */
	test("delivers an added node to a default subscriber", () => {
		const deliveries: Element[][] = [];
		unsubscribes.push(subscribe(".yte-overlay", (elements) => deliveries.push(elements)));
		const row = node(true);
		dispatch([childList([], [row])]);
		expect(deliveries).toEqual([[row]]);
	});

	test("delivers a removed node to a subscriber that opted into removed", () => {
		const deliveries: Element[][] = [];
		unsubscribes.push(
			subscribe(".yte-overlay", (elements) => deliveries.push(elements), { removed: true })
		);
		const overlay = node(true);
		dispatch([childList([overlay], [])]);
		expect(deliveries).toEqual([[overlay]]);
	});

	test("does not deliver an added node to a subscriber that opted into removed", () => {
		const deliveries: Element[][] = [];
		unsubscribes.push(
			subscribe(".yte-overlay", (elements) => deliveries.push(elements), { removed: true })
		);
		dispatch([childList([], [node(true)])]);
		expect(deliveries).toEqual([]);
	});

	test("does not deliver a removed node to a default subscriber", () => {
		const deliveries: Element[][] = [];
		unsubscribes.push(subscribe(".yte-overlay", (elements) => deliveries.push(elements)));
		dispatch([childList([node(true)], [])]);
		expect(deliveries).toEqual([]);
	});

	test("skips a removed node that does not match the subscriber's selector", () => {
		const deliveries: Element[][] = [];
		unsubscribes.push(
			subscribe(".yte-overlay", (elements) => deliveries.push(elements), { removed: true })
		);
		dispatch([childList([node(false)], [])]);
		expect(deliveries).toEqual([]);
	});

	// ─── Detached-root refcounting ────────────────────────────────────────

	/**
	 * A parent the shared observer cannot reach: `getRootNode()` answers with something other than the
	 * document (the bus's `isCoveredBySharedObserver` gate then sends it down the refcounted-root path)
	 * and `contains` reports only the children a test hands it, so a shared-root node counts as outside a
	 * detached parent the way it would in a real detached tree.
	 */
	const makeDetachedParent = (): { children: Set<Element>; parent: Element } => {
		const children = new Set<Element>();
		const parent = {
			contains: (element: Element) => children.has(element),
			getRootNode: () => ({}),
			nodeType: 1
		} as unknown as Element;
		return { children, parent };
	};

	/** The observer the bus built for a detached parent root; fails loudly when the bus built none. */
	const rootObserverFor = (parent: Element): TestMutationObserver => {
		const built = TestMutationObserver.instances.find((instance) =>
			instance.observedRoots.includes(parent)
		);
		if (!built) throw new Error("the bus built no root observer for that parent");
		return built;
	};

	/** How many observers the bus has constructed so far; the shared one is built at module load. */
	const observerCount = (): number => {
		const { instances } = TestMutationObserver;
		const { length } = instances;
		return length;
	};

	test("builds one root observer for two subscriptions to the same detached parent", () => {
		const before = observerCount();
		const { children, parent } = makeDetachedParent();
		const row = node(true);
		children.add(row);
		const firstDeliveries: Element[][] = [];
		const secondDeliveries: Element[][] = [];
		unsubscribes.push(
			subscribe(".yte-detached-a", (elements) => firstDeliveries.push(elements), { parent })
		);
		unsubscribes.push(
			subscribe(".yte-detached-b", (elements) => secondDeliveries.push(elements), { parent })
		);
		expect(TestMutationObserver.instances).toHaveLength(before + 1);
		const [rootObserver] = TestMutationObserver.instances.slice(before);
		expect(rootObserver.observedRoots).toEqual([parent]);
		expect(rootObserver.disconnectCalls).toBe(0);
		rootObserver.callback([childList([], [row])]);
		expect(firstDeliveries).toEqual([[row]]);
		expect(secondDeliveries).toEqual([[row]]);
	});

	test("keeps the root observer alive until the last subscriber to that parent unsubscribes", () => {
		const { parent } = makeDetachedParent();
		const unsubscribeFirst = subscribe(".yte-detached-a", () => {}, { parent });
		const unsubscribeSecond = subscribe(".yte-detached-b", () => {}, { parent });
		unsubscribes.push(unsubscribeFirst, unsubscribeSecond);
		const rootObserver = rootObserverFor(parent);
		expect(rootObserver.disconnectCalls).toBe(0);
		unsubscribeFirst();
		expect(rootObserver.disconnectCalls).toBe(0);
		unsubscribeSecond();
		expect(rootObserver.disconnectCalls).toBe(1);
	});

	test("gives a second detached parent its own root observer", () => {
		const first = makeDetachedParent();
		const second = makeDetachedParent();
		const before = observerCount();
		unsubscribes.push(subscribe(".yte-detached", () => {}, { parent: first.parent }));
		unsubscribes.push(subscribe(".yte-detached", () => {}, { parent: second.parent }));
		expect(TestMutationObserver.instances).toHaveLength(before + 2);
		const [firstObserver, secondObserver] = TestMutationObserver.instances.slice(before);
		expect(firstObserver.observedRoots).toEqual([first.parent]);
		expect(secondObserver.observedRoots).toEqual([second.parent]);
		expect(firstObserver.disconnectCalls).toBe(0);
		expect(secondObserver.disconnectCalls).toBe(0);
	});

	// ─── Delivery routing (fromSharedRoot) ─────────────────────────────────

	test("routes a detached-root record to that root's subscribers only", () => {
		const first = makeDetachedParent();
		const second = makeDetachedParent();
		const row = node(true);
		first.children.add(row);
		const ownRootDeliveries: Element[][] = [];
		const otherRootDeliveries: Element[][] = [];
		const sharedDeliveries: Element[][] = [];
		unsubscribes.push(
			subscribe(".yte-detached", (elements) => ownRootDeliveries.push(elements), {
				parent: first.parent
			})
		);
		unsubscribes.push(
			subscribe(".yte-detached", (elements) => otherRootDeliveries.push(elements), {
				parent: second.parent
			})
		);
		unsubscribes.push(subscribe(".yte-detached", (elements) => sharedDeliveries.push(elements)));
		rootObserverFor(first.parent).callback([childList([], [row])]);
		expect(ownRootDeliveries).toEqual([[row]]);
		expect(otherRootDeliveries).toEqual([]);
		expect(sharedDeliveries).toEqual([]);
	});

	test("routes a shared-root record to parentless subscribers only", () => {
		const { children, parent } = makeDetachedParent();
		const inside = node(true);
		const sharedRow = node(true);
		children.add(inside);
		const ownRootDeliveries: Element[][] = [];
		const sharedDeliveries: Element[][] = [];
		unsubscribes.push(subscribe(".yte-detached", (elements) => sharedDeliveries.push(elements)));
		unsubscribes.push(
			subscribe(".yte-detached", (elements) => ownRootDeliveries.push(elements), { parent })
		);
		dispatch([childList([], [sharedRow])]);
		expect(sharedDeliveries).toEqual([[sharedRow]]);
		expect(ownRootDeliveries).toEqual([]);
		rootObserverFor(parent).callback([childList([], [inside])]);
		expect(ownRootDeliveries).toEqual([[inside]]);
		expect(sharedDeliveries).toEqual([[sharedRow]]);
	});

	// ─── Re-subscribe after the last release ───────────────────────────────

	test("builds a new root observer when the same parent is subscribed again after release", () => {
		const before = observerCount();
		const { children, parent } = makeDetachedParent();
		const unsubscribe = subscribe(".yte-detached", () => {}, { parent });
		expect(TestMutationObserver.instances).toHaveLength(before + 1);
		const [firstObserver] = TestMutationObserver.instances.slice(before);
		unsubscribe();
		expect(firstObserver.disconnectCalls).toBe(1);
		const deliveries: Element[][] = [];
		unsubscribes.push(
			subscribe(".yte-detached", (elements) => deliveries.push(elements), { parent })
		);
		expect(TestMutationObserver.instances).toHaveLength(before + 2);
		const [, freshObserver] = TestMutationObserver.instances.slice(before);
		expect(freshObserver).not.toBe(firstObserver);
		expect(freshObserver.observedRoots).toEqual([parent]);
		expect(freshObserver.disconnectCalls).toBe(0);
		const row = node(true);
		children.add(row);
		freshObserver.callback([childList([], [row])]);
		expect(deliveries).toEqual([[row]]);
	});
});
