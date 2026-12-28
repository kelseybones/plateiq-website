// The plate at the top of the page, the launch list and the target calculator.
(() => {
  const format = (n) => n.toLocaleString("en-GB");
  const byId = (id) => document.getElementById(id);
  const still = matchMedia("(prefers-reduced-motion: reduce)");

  // Rolls a number from what it shows now to a new value. `delay` and `time` are in milliseconds.
  const rolling = new WeakMap(); // the frame each number is waiting for
  const settlesAt = new WeakMap(); // the value each number is heading to
  const roll = (el, to, { from = parseFloat(el.textContent.replace(",", "")), time = 400, delay = 0, decimals = 0 } = {}) => {
    cancelAnimationFrame(rolling.get(el));
    settlesAt.set(el, to);
    const show = (n) => { el.textContent = decimals ? n.toFixed(decimals) : format(Math.round(n)); };
    if (still.matches || from === to) return show(to);
    show(from);
    const start = performance.now() + delay;
    const step = (now) => {
      const t = Math.min(1, Math.max(0, (now - start) / time));
      show(t === 1 ? to : from + (to - from) * (1 - (1 - t) ** 3));
      if (t < 1) rolling.set(el, requestAnimationFrame(step));
    };
    rolling.set(el, requestAnimationFrame(step));
  };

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
    return DAY_GOAL - eaten;
  };

  for (const meal of meals) {
    meal.addEventListener("click", () => {
      meal.setAttribute("aria-pressed", meal.getAttribute("aria-pressed") !== "true");
      document.documentElement.classList.add("settled"); // the opening animation is over once someone taps
      const left = drawPlate();
      roll(byId("kcal-left"), left);
      byId("plate-status").textContent = `${format(left)} kcal left`;
    });
  }

  // ---- Launch list ----
  // This key is meant to be public. All it can do here is add an address: the list can't be read with it.
  const LIST_URL = "https://mrqwmajlgyeutlqlnscn.supabase.co/rest/v1/rpc/join_launch_list";
  const LIST_KEY = "sb_publishable_2C6cO3sdMbjHcuhkJcvJhA_piHXXfnH";
  const launch = byId("launch");
  const email = byId("launch-email");
  const send = launch.querySelector("button");
  let sending = false;

  const refuse = (text, wrongEmail) => {
    byId("launch-error").textContent = text;
    email.setAttribute("aria-invalid", wrongEmail);
    if (wrongEmail) email.focus();
  };

  launch.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (sending) return;
    const address = email.value.trim();
    if (!/^[^@\s]+@[^@\s.]+(\.[^@\s.]+)+$/.test(address)) {
      return refuse(address ? "Check your email address. It should look like you@example.com" : "Enter your email address", true);
    }
    refuse("", false);
    sending = true;
    send.setAttribute("aria-disabled", "true");
    send.textContent = "Sending";
    try {
      const reply = await fetch(LIST_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json", apikey: LIST_KEY },
        body: JSON.stringify({ email: address }),
        signal: AbortSignal.timeout(15000),
      });
      if (!reply.ok) throw new Error(reply.status);
      launch.hidden = true;
      const done = byId("launch-done");
      done.textContent = `You’re on the list. We’ll send ${address} an email to say so, and another when PlateIQ launches.`;
      done.focus();
    } catch {
      refuse("That didn’t work. Check your connection and try again in a few minutes.", false);
    } finally {
      sending = false;
      send.removeAttribute("aria-disabled");
      send.textContent = "Tell me";
    }
  });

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

  // Screen readers hear the answer once the person stops typing, not after every key
  let telling;
  const tell = (text) => {
    clearTimeout(telling);
    telling = setTimeout(() => { byId("result-status").textContent = text; }, 700);
  };

  const drawTargets = () => {
    const age = +value("age");
    const weightLb = metric ? +value("weight") * LB_PER_KG : +value("weight");
    const heightCm = metric ? +value("height") : (+value("feet") * 12 + +value("inch")) * 2.54;
    const help = problem(age, weightLb, heightCm);
    byId("result-ok").hidden = !!help;
    byId("result-help").hidden = !help;
    byId("result-help").textContent = help;
    tell(help);
    const wrong = !help ? [] : /age/.test(help) ? ["age"] : /weight/.test(help) ? ["weight"] : ["height", "feet", "inch"];
    for (const id of ["age", "weight", "height", "feet", "inch"]) byId(id).setAttribute("aria-invalid", wrong.includes(id));
    if (help) return;
    const targets = calcTargets({ weightLb, heightCm, age, level: value("activity"), ...picked });
    byId("why").textContent = explain(targets.kcal);
    for (const name of ["kcal", "protein", "carbs", "fat"]) roll(byId(name), targets[name]);
    tell(`${format(targets.kcal)} kcal a day. Protein ${targets.protein} g, carbs ${targets.carbs} g, fat ${targets.fat} g`);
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

  drawTargets(); // in case the browser kept someone's earlier answers
  clearTimeout(telling);

  // ---- Opening and scrolling ----
  if (still.matches) return;
  document.documentElement.classList.add("js");
  roll(byId("kcal-left"), drawPlate(), { from: DAY_GOAL, time: 1200, delay: 400 }); // in step with the ring filling

  const seen = new IntersectionObserver((entries) => {
    for (const { isIntersecting, target } of entries) {
      if (!isIntersecting) continue;
      seen.unobserve(target);
      target.classList.add("seen");
      const numbers = target.id === "result-ok" ? ["kcal", "protein", "carbs", "fat"].map(byId) : target.querySelectorAll("[data-count]");
      for (const el of numbers) {
        const text = el.textContent;
        roll(el, settlesAt.get(el) ?? parseFloat(text.replace(",", "")), { from: 0, time: 900, decimals: text.includes(".") ? 1 : 0 });
      }
    }
  }, { threshold: 0.3 });
  for (const el of document.querySelectorAll("[data-reveal]")) seen.observe(el);
})();
