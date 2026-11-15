import { executeFunction } from "../utils/functionHelpers";

/** TEMPORARY: lets a browser test call the real authenticated function path. Removed right after the Miami migration. */
if (typeof window !== "undefined") {
  (window as unknown as { __ssFn: typeof executeFunction }).__ssFn = executeFunction;
}

export {};
