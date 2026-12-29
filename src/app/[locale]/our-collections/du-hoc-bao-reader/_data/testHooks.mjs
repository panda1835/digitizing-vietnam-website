// Next resolves "@/" and extensionless imports; plain Node needs telling.
import { registerHooks } from "node:module";

const SRC = new URL("../../../../../", import.meta.url).href;
registerHooks({
  resolve(specifier, context, next) {
    const named = specifier.startsWith("@/")
      ? SRC + specifier.slice(2)
      : specifier;
    if (!/^(\.|file:)/.test(named)) return next(named, context);
    try {
      return next(named, context);
    } catch {
      return next(`${named}.ts`, context);
    }
  },
});
