// 跳跃与可站立矮物的回归检查：
//   node tools/jump-selftest.mjs
// 覆盖三件事：跳得够高能越过矮栏；空中按当前脚底判碰撞，可从下层跳回广场；
// 护栏/长椅/圆桌/绿植的顶面能站，且不会在高楼层串到低层的矮物上。
import { readFile } from "node:fs/promises";
import { buildMuseum, blocked, groundAt, moveAirborne, STORY } from "../js/layout.js";

const failures = [];
function assert(cond, message) {
  if (!cond) failures.push(message);
}

const sites = [];
for (let i = 0; i < 24; i++) {
  sites.push({
    id: i + 1,
    title: "测试" + i,
    portal: "https://example.com/" + (i + 1),
    article: "https://example.com/" + (i + 1),
    cat: i % 3,
  });
}
const built = buildMuseum(sites);
const floors = built.floors;

// 1. 跳高：起跳速度 7.6 / 重力 18，约 1.6m，越得过 1.02m 的护栏。
const museumSrc = await readFile(new URL("../js/museum.js", import.meta.url), "utf8");
assert(/const JUMP_V\s*=\s*7\.6;/.test(museumSrc), "JUMP_V should be 7.6");
const jumpHeight = (7.6 * 7.6) / (2 * 18);
assert(jumpHeight > 1.5, `jump too low: ${jumpHeight.toFixed(2)}m`);

// 2. 空中按脚底判碰撞：站在地面时护栏挡路，跳到 1.2m 时放行并能穿过去。
const rail = { minX: -0.5, maxX: 0.5, minZ: -0.2, maxZ: 0.2, h: 1.02, base: 0 };
assert(blocked(0, 0, 0.3, [rail], 0) === true, "rail should block at ground");
assert(blocked(0, 0, 0.3, [rail], 1.2) === false, "rail should clear at 1.2m");
const crossed = moveAirborne(-2, 0, 4, 0, 0.3, [rail], 0, 1.2, 1);
assert(crossed.x > 1.5, `airborne should cross rail, got x=${crossed.x.toFixed(2)}`);

// 3. 矮物顶面可站：门厅圆桌 1.28m。
const table = built.tables[0];
const tableTop = 1.28;
assert(
  Math.abs(groundAt(table.x, table.z, tableTop, floors) - tableTop) < 0.02,
  "lobby table top should be standable",
);
assert(groundAt(table.x, table.z, tableTop - 0.8, floors) < tableTop - 0.5, "table should not lift from below");

// 4. 高楼层不串到低层矮物：perchAt 用 nearest + 距离上限，不能把低层顶面当地面。
const upperFoot = table.y + STORY + 0.02;
assert(
  Math.abs(groundAt(table.x, table.z, upperFoot, floors) - (table.y + STORY)) < 0.02,
  "perch must not leak across floors",
);

// 5. 广场长椅 0.55m。
const bench = built.yard.find((item) => item.kind === "bench");
assert(!!bench, "fixture should have a bench");
if (bench) {
  assert(Math.abs(groundAt(bench.x, bench.z, 0.55, floors) - 0.55) < 0.02, "bench top should be standable");
}

// 6. 绿植顶面可站；绿植不写进 walls，自检的 plant-not-in-wall 仍成立。
const plant = built.plants[0];
const plantTop = plant.y + (plant.kind === 1 ? 0.68 : plant.kind === 2 ? 0.56 : 0.9) * plant.s;
assert(
  Math.abs(groundAt(plant.x, plant.z, plantTop + 0.02, floors) - plantTop) < 0.03,
  "plant top should be standable",
);

if (failures.length) {
  console.log(failures.join("\n"));
  process.exit(1);
}
console.log("jump selftest ok");
