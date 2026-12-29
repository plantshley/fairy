// Style for one .floaty item in a grid, so no two neighbors move together. Each
// value steps by its own amount, picked so items beside or below each other in 2
// to 4 columns stay out of step.
const scatter = (index, step) => (index * step) % 1;

export const floatRhythm = (index) => {
  const time = 5.5 + scatter(index + 1, 0.618) * 4.5;
  return {
    '--float-t': `${time.toFixed(2)}s`,
    '--float-d': `${(-time * scatter(index + 1, 0.4142)).toFixed(2)}s`,
    '--float-y': `${(-6 - scatter(index + 1, 0.5698) * 8).toFixed(1)}px`,
    '--float-x': `${(scatter(index + 1, 0.3247) * 8 - 4).toFixed(1)}px`,
    '--float-r': `${(scatter(index + 1, 0.8393) * 4 - 2).toFixed(2)}deg`,
  };
};
