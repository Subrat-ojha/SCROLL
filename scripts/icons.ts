import sharp from "sharp";
import { readFileSync } from "node:fs";

async function main() {
  const svg = readFileSync("public/icons/icon.svg");
  const maskableSvg = readFileSync("public/icons/maskable.svg");
  const jobs = [
    ["public/icons/icon-192.png", 192, svg],
    ["public/icons/icon-512.png", 512, svg],
    ["public/icons/apple-touch-icon.png", 180, svg],
    ["public/icons/maskable-512.png", 512, maskableSvg],
  ] as const;

  for (const [path, size, source] of jobs) {
    await sharp(source).resize(size, size).png().toFile(path);
    console.log("wrote", path);
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
