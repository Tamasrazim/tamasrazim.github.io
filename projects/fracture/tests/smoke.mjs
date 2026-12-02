import { chromium } from "playwright";

const origin = process.env.FRACTURE_TEST_ORIGIN || "http://127.0.0.1:4173";
const errors = [];
let browser;

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

function assertClean(stage) {
  if (errors.length) {
    throw new Error(`Browser errors during ${stage}:\n${errors.join("\n")}`);
  }
}

try {
  browser = await chromium.launch({
    headless: true,
    args: [
      "--enable-webgl",
      "--ignore-gpu-blocklist",
      "--use-gl=angle",
      "--use-angle=swiftshader",
      "--enable-unsafe-swiftshader"
    ]
  });

  const context = await browser.newContext({
    viewport: { width: 1365, height: 768 },
    deviceScaleFactor: 1,
    hasTouch: true
  });
  const page = await context.newPage();

  page.on("pageerror", error => errors.push(error.stack || error.message));
  page.on("console", message => {
    if (message.type() === "error") errors.push(message.text());
  });

  const response = await page.goto(
    `${origin}/projects/fracture/FRACTURE.html`,
    { waitUntil: "domcontentloaded" }
  );
  assert(response && response.ok(), "FRACTURE game page did not return HTTP 200.");

  try {
    await page.locator("#m").waitFor({ state: "visible", timeout: 15000 });
  } catch (error) {
    const startupState = await page.evaluate(() => ({
      introPresent: !!document.querySelector("#brand-intro"),
      introClass: document.querySelector("#brand-intro")?.className || "",
      menuClass: document.querySelector("#m")?.className || "",
      atlasStatus: document.querySelector("#texture-status")?.textContent || ""
    }));
    throw new Error(`FRACTURE menu did not appear: ${JSON.stringify(startupState)}; browser errors: ${errors.join(" | ")}; ${error.message}`);
  }

  const graphics = await page.evaluate(() => {
    const canvas = document.querySelector("#c");
    const gl = canvas && canvas.getContext("webgl2");
    return {
      available: !!gl,
      version: gl ? gl.getParameter(gl.VERSION) : "",
      width: canvas ? canvas.width : 0,
      height: canvas ? canvas.height : 0
    };
  });
  assert(graphics.available, "WebGL2 context was not created.");
  assert(graphics.width > 0 && graphics.height > 0, "Render canvas has no drawing buffer.");

  await page.waitForFunction(
    () => document.querySelector("#texture-status")?.textContent.includes("32 SURFACE SETS ONLINE"),
    null,
    { timeout: 15000 }
  );

  await page.waitForFunction(
    () => window.__fractureThreeModels?.ready === true,
    null,
    { timeout: 30000 }
  );
  const threeBoot = await page.evaluate(() => window.__fractureThreeModels.status());
  assert(threeBoot.version === "187", `Expected Three.js r187, got ${threeBoot.version}.`);
  assert(threeBoot.rifle, "Three.js rifle model was not created.");

  await page.locator('#m [data-a="cont"]').click();
  await page.waitForTimeout(350);
  const startState = await page.evaluate(() => ({
    hudDisplay: document.querySelector("#hud")?.style.display,
    menuClass: document.querySelector("#m")?.className,
    pauseClass: document.querySelector("#p")?.className,
    combatClass: document.querySelector("#combat")?.className,
    heading: document.querySelector("#hl")?.textContent,
    hint: document.querySelector("#hint")?.textContent
  }));
  assert(startState.hudDisplay === "flex", `Continue did not start the game: ${JSON.stringify(startState)}; browser errors: ${errors.join(" | ")}`);
  assert(startState.heading.includes("First Fracture"), `The first stage title is missing: ${startState.heading}`);
  assert(startState.hint.includes("Training route"), `The opening tutorial hint is missing: ${startState.hint}`);
  const crosshair = await page.locator("#cx").evaluate(node => ({
    display: getComputedStyle(node).display,
    marker: getComputedStyle(node, "::before").content
  }));
  assert(crosshair.display === "block" && crosshair.marker !== "none", `Combat crosshair did not appear: ${JSON.stringify(crosshair)}`);
  await page.locator("#combat.on").waitFor({ state: "visible" });
  await page.waitForFunction(
    () => {
      const status = window.__fractureThreeModels?.status?.();
      return status && status.visibleSentinels >= 2 && status.visibleCrates >= 2 && status.renderCalls > 0;
    },
    null,
    { timeout: 10000 }
  );
  const modelStatus = await page.evaluate(() => window.__fractureThreeModels.status());
  assert(modelStatus.sentinelModels >= 2, "Three.js sentinel models were not built.");
  assert(modelStatus.supplyCrates >= 2, "Three.js supply crates were not built.");
  assert(modelStatus.rifleParts >= 8, `The rifle material batches are missing: ${modelStatus.rifleParts} parts.`);
  assert(modelStatus.renderCalls <= 250, `Static model geometry is not batched efficiently: ${modelStatus.renderCalls} Three.js draw calls.`);
  assert(
    modelStatus.environmentStats &&
    modelStatus.environmentStats.buildings + modelStatus.environmentStats.towers > 0,
    "The industrial biome did not build its procedural architecture."
  );
  assert(
    modelStatus.environmentStats.buildingWindows > 0,
    "Industrial buildings are missing their emissive window details."
  );
  assert(modelStatus.terrainTiles >= 10, `Terrain shelves were not generated: ${modelStatus.terrainTiles}.`);
  assert(modelStatus.terrainVisible >= 10, `Terrain shelves are not visible: ${modelStatus.terrainVisible}.`);
  assert(
    modelStatus.continuousLandscape?.enabled &&
    modelStatus.continuousLandscape.meshCount === 6 &&
    modelStatus.continuousLandscape.vertices > 1000 &&
    modelStatus.continuousLandscape.details?.total >= 250 &&
    modelStatus.continuousLandscape.details?.rocks >= 80,
    `The continuous biome landscape was not generated: ${JSON.stringify(modelStatus.continuousLandscape)}.`
  );
  assert(
    modelStatus.continuousLandscape.clearance >= 24,
    `The visual landscape is too close to the parkour route: ${modelStatus.continuousLandscape.clearance} units.`
  );
  assert(modelStatus.rockInstances > 0, "Natural terrain detail instances were not generated.");
  assert(
    modelStatus.hazardModels &&
    modelStatus.hazardModels.total === modelStatus.hazardModels.laser +
      modelStatus.hazardModels.crusher + modelStatus.hazardModels.vent,
    "Three.js hazard model diagnostics are missing or inconsistent."
  );
  const glError = await page.evaluate(() => document.querySelector("#c").getContext("webgl2").getError());
  assert(glError === 0, `WebGL reported an error after terrain and weapon rendering: ${glError}.`);

  const touchControls = await page.locator("#touch [data-touch]").evaluateAll(nodes =>
    nodes.map(node => node.dataset.touch)
  );
  for (const action of ["jump", "dash", "emp", "crouch", "sprint", "fire", "reload", "fullscreen", "pause"]) {
    assert(touchControls.includes(action), `Missing touch action: ${action}.`);
  }
  const pauseInset = await page.locator("#touch-pause").evaluate(node => getComputedStyle(node).right);
  assert(pauseInset !== "auto" && pauseInset !== "0px", "Touch pause safe-area positioning is not applied.");

  // Firing adds camera shake. This catches projection-matrix regressions in the render loop.
  await page.keyboard.press("f");
  await page.waitForTimeout(300);
  assertClean("initial gameplay and weapon fire");

  await page.keyboard.press("Escape");
  await page.locator("#p").waitFor({ state: "visible" });
  await page.locator('#p [data-a="res"]').click();
  await page.locator("#hud").waitFor({ state: "visible" });
  assertClean("pause and resume");

  await page.keyboard.press("Escape");
  await page.locator("#p").waitFor({ state: "visible" });
  await page.locator('#p [data-a="sel"]').click();
  await page.locator("#s").waitFor({ state: "visible" });
  const levelCount = await page.locator("#s .card").count();
  assert(levelCount === 100, `Expected 100 campaign stages, found ${levelCount}.`);

  await page.locator('#s .card[data-i="0"]').click();
  await page.locator("#hud").waitFor({ state: "visible" });
  await page.waitForTimeout(200);
  assertClean("level select and stage launch");

  // Rebuild every biome through the same runtime stage loader to catch stale
  // instance buffers, missing prop families, and WebGL state leakage on swaps.
  let visualHazardsAcrossBiomes = 0;
  for (let biome = 0; biome < 8; biome++) {
    const loaded = await page.evaluate(index => {
      load(index);
      place0(G.cp0);
      G.state = "play";
      return {
        level: G.i, biome: G.envBiome, state: G.state,
        platforms: G.B.length, props: G.props.length,
        hazards: G.B.filter(b => b.on && b.t >= 11 && b.t <= 13).length
      };
    }, biome);
    assert(
      loaded.level === biome && loaded.biome === biome,
      `The game loader did not switch to biome ${biome}: ${JSON.stringify(loaded)}`
    );
    try {
      await page.waitForFunction(
        index => {
          const status = window.__fractureThreeModels?.status?.();
          return status?.environmentStats?.biome === index && status.renderCalls > 0;
        },
        biome,
        { polling: 100, timeout: 30000 }
      );
    } catch (error) {
      const diagnostic = await page.evaluate(() => ({
        game: { level: G.i, biome: G.envBiome, state: G.state, platforms: G.B.length, props: G.props.length },
        model: window.__fractureThreeModels?.status?.()
      }));
      throw new Error(`Biome ${biome} failed to reach the Three.js renderer. State: ${JSON.stringify(diagnostic)}. Browser errors: ${errors.join("\n")}\n${error.message}`);
    }
    const sample = await page.evaluate(() => {
      const status = window.__fractureThreeModels.status();
      return {
        biome: status.environmentStats.biome,
        propCount: status.environmentStats.propCount,
        terrainTiles: status.terrainTiles,
        terrainVisible: status.terrainVisible,
        renderCalls: status.renderCalls,
        hazardModels: status.hazardModels,
        continuousLandscape: status.continuousLandscape,
        lastRenderView: status.lastRenderView
      };
    });
    assert(sample.biome === biome, `The renderer did not switch to biome ${biome}: ${JSON.stringify(sample)}`);
    assert(sample.propCount > 0, `Biome ${biome} has no built environmental prop geometry.`);
    assert(
      sample.continuousLandscape.enabled &&
      sample.continuousLandscape.level === biome &&
      sample.continuousLandscape.biome === biome &&
      sample.continuousLandscape.clearance >= 24 &&
      sample.continuousLandscape.meshCount === 6 &&
      sample.continuousLandscape.details?.total >= 250 &&
      sample.continuousLandscape.details?.rocks >= 80,
      `Biome ${biome} continuous landscape failed to rebuild safely: ${JSON.stringify(sample.continuousLandscape)}.`
    );
    assert(
      sample.hazardModels.total === loaded.hazards,
      `Biome ${biome} hazard models do not match the generated stage data: ${JSON.stringify(sample.hazardModels)} vs ${loaded.hazards}.`
    );
    visualHazardsAcrossBiomes += sample.hazardModels.total;
    assert(sample.terrainTiles >= 10, `Biome ${biome} lost its terrain shelves: ${sample.terrainTiles}.`);
    assert(sample.terrainVisible >= 10, `Biome ${biome} terrain shelves are hidden: ${sample.terrainVisible}.`);
    assert(sample.renderCalls <= 250, `Biome ${biome} exceeded the draw-call budget: ${sample.renderCalls}.`);
    assert(
      sample.continuousLandscape.details.plants + sample.continuousLandscape.details.foliage > 300 ||
      biome === 0 || biome === 2 || biome === 3 || biome === 6 || biome === 7,
      `Biome ${biome} lost its expected vegetation density: ${JSON.stringify(sample.continuousLandscape.details)}.`
    );
    const glError = await page.evaluate(() => document.querySelector("#c").getContext("webgl2").getError());
    assert(glError === 0, `WebGL reported an error after rebuilding biome ${biome}: ${glError}.`);
  }
  assert(visualHazardsAcrossBiomes > 0, "The eight-stage smoke sweep did not generate any 3D timed hazards.");
  await page.evaluate(() => {
    load(0);
    place0(G.cp0);
  });
  await page.waitForFunction(
    () => window.__fractureThreeModels?.status?.().environmentStats?.biome === 0,
    null,
    { polling: 100, timeout: 30000 }
  );
  assertClean("eight-biome environment rebuilds and stage restore");

  console.log("FRACTURE browser smoke: PASS");
  console.log(`WebGL: ${graphics.version}`);
  console.log(`Three.js: r${modelStatus.version} | sentries: ${modelStatus.visibleSentinels} | crates: ${modelStatus.visibleCrates} | model draw calls: ${modelStatus.renderCalls}`);
  console.log("Verified: boot, both material atlases, Three.js rifle, sentries and crates, weapon fire, pause/resume, 100-stage select, plus all eight biome and continuous-landscape rebuilds.");
} catch (error) {
  console.error(error);
  process.exitCode = 1;
} finally {
  if (browser) await browser.close();
}
