// Compatibility hub: the domain modules own the declarations; importers keep
// resolving "@/src/types" until they migrate naturally.
export * from "./config";
export * from "./features";
export * from "./messages";
export * from "./utility";
