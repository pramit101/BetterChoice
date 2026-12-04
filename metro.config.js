const path = require("path");
const { getDefaultConfig } = require("expo/metro-config");
const { withNativeWind } = require("nativewind/metro");

const config = getDefaultConfig(__dirname);

const nativeWindConfig = withNativeWind(config, { input: "./global.css" });

// Supabase depends on tslib. On web (including Expo's Node pre-render),
// tslib's "import" entry does `import tslib from "../tslib.js"`, and that
// CommonJS file marks itself __esModule, so the default import is undefined
// ("Cannot destructure property '__extends' of 'tslib.default'").
// Point web at tslib's plain ES module build instead. Native is unaffected.
const tslibEsm = path.join(__dirname, "node_modules/tslib/tslib.es6.js");
const upstreamResolve = nativeWindConfig.resolver.resolveRequest;

nativeWindConfig.resolver.resolveRequest = (context, moduleName, platform) => {
  if (platform === "web" && moduleName === "tslib") {
    return { type: "sourceFile", filePath: tslibEsm };
  }
  return (upstreamResolve ?? context.resolveRequest)(
    context,
    moduleName,
    platform,
  );
};

module.exports = nativeWindConfig;
