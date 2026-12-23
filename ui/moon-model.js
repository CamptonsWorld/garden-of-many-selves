// Angles here are geocentric. No location, birth chart, remote API or server clock.
(function (root) {
  "use strict";
  const phases = ["New Moon", "Waxing Crescent", "First Quarter", "Waxing Gibbous",
    "Full Moon", "Waning Gibbous", "Last Quarter", "Waning Crescent"];
  const invitations = [
    "What would you like to begin in private, before anyone else knows?",
    "What small sign would tell you that something is taking root?",
    "Which choice could you make with what you already know?",
    "What part of your work would you like to linger over?",
    "What deserves a moment in the light?",
    "What have you learned that someone else might like to hear?",
    "Which unfinished thing would you be happy to set down?",
    "Where could you leave a little space in tomorrow’s plans?"
  ];
  function at(astro, date) {
    const angle = astro.MoonPhase(date);
    const lit = astro.Illumination("Moon", date);
    const index = Math.round(angle / 45) % 8;
    return {
      angle, index, phase: phases[index], prompt: invitations[index],
      percent: lit.phase_fraction * 100,
      sign: Math.floor(astro.EclipticGeoMoon(date).lon / 30),
      waxing: angle < 180, phaseAngle: lit.phase_angle * Math.PI / 180
    };
  }
  function upcoming(astro, date) {
    const list = [];
    let q = astro.SearchMoonQuarter(date);
    for (let i = 0; i < 4; i++) {
      list.push({date:q.time.date, name:phases[2*q.quarter], quarter:q.quarter});
      q = astro.NextMoonQuarter(q);
    }
    return list;
  }
  function breath(pattern, ms) {
    const [into, out] = pattern.seconds;
    const period = into + out, elapsed = Math.max(0, ms/1000);
    const spent = elapsed % period, done = elapsed >= period * pattern.cycles;
    const inhaling = spent < into;
    return {
      done, label:done ? "Complete" : inhaling ? "Breathe in" : "Breathe out",
      count:done ? 0 : Math.ceil((inhaling ? into : period) - spent),
      fraction:done ? 0 : inhaling ? spent / into : (period - spent) / out,
      cycles:Math.min(pattern.cycles, Math.floor(elapsed / period))
    };
  }
  const api = {at, phases, upcoming, breath};
  if (typeof module === "object") module.exports = api;
  else root.GardenMoon = api;
})(globalThis);
