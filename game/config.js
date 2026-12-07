// Tuning numbers: {value,min,max,step}. Read through `tune.x`.
(function (root) {
  var TUNE = {
    gravity:    { value: 0.55, min: 0.3, max: 1.0, step: 0.01 },
    maxFall:    { value: 12,   min: 6,   max: 20,  step: 0.5 },
    runSpeed:   { value: 4,    min: 2,   max: 7,   step: 0.1 },
    groundAcc:  { value: 0.35, min: 0.1, max: 1,   step: 0.05 },
    airAcc:     { value: 0.2,  min: 0.05, max: 1,  step: 0.05 },
    jumpVel:    { value: 10.2, min: 7,   max: 14,  step: 0.1 },
    jumpCut:    { value: 0.5,  min: 0.2, max: 1,   step: 0.05 },
    springVel:  { value: 15,   min: 10,  max: 20,  step: 0.5 },
    coyote:     { value: 6,    min: 0,   max: 12,  step: 1 },
    jumpBuffer: { value: 6,    min: 0,   max: 12,  step: 1 },
    deathPause: { value: 40,   min: 10,  max: 90,  step: 1 },
    winPause:   { value: 30,   min: 10,  max: 90,  step: 1 },
    trapFallG:  { value: 0.5,  min: 0.1, max: 1.5, step: 0.05 },
    doorSpeed:  { value: 11,    min: 2,   max: 20,  step: 0.5 },
    spikeRise:  { value: 0.34, min: 0.05, max: 1,  step: 0.05 },
    ceilSpeed:  { value: 0.85,  min: 0.2, max: 2,   step: 0.05 }
  };
  var tune = {};
  for (var k in TUNE) tune[k] = TUNE[k].value;
  root.TUNE = TUNE;
  root.tune = tune;
})(typeof window !== 'undefined' ? window : globalThis);
