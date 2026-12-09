// Makes the PNG icons from src/logo.svg. Run once after changing the logo: npm run icons
import sharp from "sharp";
const svg = "src/logo.svg";
await sharp(svg, { density: 1200 }).resize(192, 192).png().toFile("src/icon-192.png");
await sharp(svg, { density: 1200 }).resize(512, 512).png().toFile("src/icon-512.png");
await sharp(svg, { density: 1200 }).resize(1024, 1024).png().toFile("resources/icon.png");
// Android adaptive icon: logo on the brand colour with safe margins
const fg = await sharp(svg, { density: 1200 }).resize(680, 680).png().toBuffer();
await sharp({ create: { width: 1024, height: 1024, channels: 4, background: "#0F2466" } }).composite([{ input: fg, gravity: "center" }]).png().toFile("resources/icon-foreground.png");
await sharp({ create: { width: 1024, height: 1024, channels: 4, background: "#0F2466" } }).png().toFile("resources/icon-background.png");
await sharp({ create: { width: 2732, height: 2732, channels: 4, background: "#0F2466" } }).composite([{ input: await sharp(svg, { density: 1200 }).resize(700, 700).png().toBuffer(), gravity: "center" }]).png().toFile("resources/splash.png");
console.log("Icons made ✔");
