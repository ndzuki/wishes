import { copyFile, mkdir, readdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { resolve } from "node:path";

const root = fileURLToPath(new URL("..", import.meta.url));
const sourceDirectory = resolve(root, "node_modules/three/build");
const destinationDirectory = resolve(root, "vendor");
await mkdir(destinationDirectory, { recursive: true });

const runtimeFiles = (await readdir(sourceDirectory)).filter(
  (name) =>
    name.endsWith(".min.js") &&
    (name.startsWith("three.module") || name.startsWith("three.core")),
);

for (const filename of runtimeFiles) {
  await copyFile(
    resolve(sourceDirectory, filename),
    resolve(destinationDirectory, filename),
  );
  console.log(`Copied ${filename}`);
}
