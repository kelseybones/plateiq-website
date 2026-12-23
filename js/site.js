// The plate at the top of the page, and the target calculator.
(() => {
  const format = (n) => n.toLocaleString("en-GB");
  const byId = (id) => document.getElementById(id);

  // ---- Plate: tap a meal to add it or take it off ----
  const DAY_GOAL = 2800;
  const RING = 2 * Math.PI * 250; // the ring's radius is 250
  const TRIM = 38; // round line ends (30) plus an 8 gap between meals
  const meals = [...document.querySelectorAll(".meal")];

  const drawPlate = () => {
    let eaten = 0;
    for (const meal of meals) {
      const on = meal.getAttribute("aria-pressed") === "true";
      const kcal = on ? +meal.dataset.kcal : 0;
      const arc = byId(`arc-${meal.dataset.meal}`);
      const mini = meal.querySelector(".mini");
      const start = (eaten / DAY_GOAL) * RING;
      const length = on ? (kcal / DAY_GOAL) * RING - TRIM : 0;
      arc.setAttribute("stroke-dasharray", `${length.toFixed(1)} ${RING.toFixed(1)}`);
      arc.setAttribute("stroke-dashoffset", (-(start + TRIM / 2)).toFixed(1));
      mini.setAttribute("stroke-dasharray", `${((kcal / DAY_GOAL) * 100).toFixed(1)} 100`);
      arc.classList.toggle("off", !on);
      mini.classList.toggle("off", !on);
      eaten += kcal;
    }
    byId("kcal-left").textContent = format(DAY_GOAL - eaten);
  };

  for (const meal of meals) {
    meal.addEventListener("click", () => {
      meal.setAttribute("aria-pressed", meal.getAttribute("aria-pressed") !== "true");
      drawPlate();
    });
  }

  // ---- Target calculator ----
  // Same sum as calcTargets in the PlateIQ app (src/onboarding.jsx). If one changes, change the other.
  const LB_PER_KG = 2.20462262;
  const SEX_ADJUST = { male: 5, female: -161, unspecified: -78 };
  const ACTIVITY = { sedentary: 1.2, light: 1.375, moderate: 1.55, very: 1.725, athlete: 1.9 };
  const PROTEIN_PER_LB = { muscle: 1, fat: 1.1, maint: 0.9 };
  const MIN_CALORIES = 1200;

  const calcTargets = ({ weightLb, heightCm, age, sex, level, goal }) => {
    const resting = 10 * weightLb * 0.45359237 + 6.25 * heightCm - 5 * age + SEX_ADJUST[sex];
    const burned = resting * ACTIVITY[level];
    const wanted = burned * (goal === "muscle" ? 1.1 : 1) - (goal === "fat" ? 500 : 0);
    const kcal = Math.max(MIN_CALORIES, Math.round(wanted / 10) * 10);
    const protein = Math.round(weightLb * PROTEIN_PER_LB[goal]);
    return {
      kcal,
      protein,
      carbs: Math.max(0, Math.round((kcal * 0.75 - protein * 4) / 4)),
      fat: Math.round((kcal * 0.25) / 9),
    };
  };

  const picked = { goal: "muscle", sex: "unspecified" };
  let metric = true;
  const value = (id) => byId(id).value;

  const explain = (kcal) => {
    if (kcal === MIN_CALORIES) return "That’s the lowest PlateIQ suggests, so progress may be slower.";
    if (picked.goal === "muscle") return "That’s 10% more than you burn, to help you build.";
    if (picked.goal === "maint") return "That matches what you burn, to hold your weight.";
    return `That’s 500 less than you burn, about ${metric ? "0.5 kg" : "1 lb"} a week.`;
  };

  // What to fix, or an empty string when everything is filled in
  const problem = (age, weightLb, heightCm) => {
    if (!(age >= 16 && age <= 100)) {
      return age > 100 || value("age").length < 2 ? "Enter an age between 16 and 100 to see your targets" : "PlateIQ is for people aged 16 and over";
    }
    if (!(weightLb >= 60 && weightLb <= 600)) {
      return `Enter a weight between ${metric ? "28 and 272 kg" : "60 and 600 lb"} to see your targets`;
    }
    if (!(heightCm >= 100 && heightCm <= 230) || (!metric && +value("inch") >= 12)) {
      return `Enter a height between ${metric ? "100 and 230 cm" : "3 ft 4 in and 7 ft 6 in"} to see your targets`;
    }
    return "";
  };

  const drawTargets = () => {
    const age = +value("age");
    const weightLb = metric ? +value("weight") * LB_PER_KG : +value("weight");
    const heightCm = metric ? +value("height") : (+value("feet") * 12 + +value("inch")) * 2.54;
    const help = problem(age, weightLb, heightCm);
    byId("result-ok").hidden = !!help;
    byId("result-help").hidden = !help;
    byId("result-help").textContent = help;
    if (help) return;
    const targets = calcTargets({ weightLb, heightCm, age, level: value("activity"), ...picked });
    byId("kcal").textContent = format(targets.kcal);
    byId("why").textContent = explain(targets.kcal);
    for (const macro of ["protein", "carbs", "fat"]) byId(macro).textContent = `${targets[macro]} g`;
  };

  const swapUnits = () => {
    const weight = +value("weight");
    if (metric) {
      const inches = Math.round(+value("height") / 2.54);
      byId("weight").value = Math.round(weight * LB_PER_KG);
      byId("feet").value = Math.floor(inches / 12);
      byId("inch").value = inches % 12;
    } else {
      byId("weight").value = Math.round(weight / LB_PER_KG);
      byId("height").value = Math.round((+value("feet") * 12 + +value("inch")) * 2.54);
    }
    metric = !metric;
    byId("weight-unit").textContent = metric ? "kg" : "lb";
    byId("height-metric").hidden = !metric;
    byId("height-imperial").hidden = metric;
    byId("swap-units").textContent = metric ? "Use pounds and feet" : "Use kilos and centimetres";
    drawTargets();
  };

  const options = [...document.querySelectorAll(".option")];
  for (const option of options) {
    option.addEventListener("click", () => {
      const { name } = option.dataset;
      picked[name] = option.value;
      for (const other of options) {
        if (other.dataset.name === name) other.setAttribute("aria-pressed", other === option);
      }
      drawTargets();
    });
  }
  for (const id of ["age", "weight", "height", "feet", "inch", "activity"]) byId(id).addEventListener("input", drawTargets);
  byId("swap-units").addEventListener("click", swapUnits);

  drawPlate();
  drawTargets();
})();
