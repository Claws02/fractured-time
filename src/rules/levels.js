// The two rooms of the prototype.
// # stone, S Sun's door, T Moon's door, s Sun starts, m Moon starts. Other letters are named in `pieces`, `gates`, `plates`.
export const SUN = 0, MOON = 1;
export const LEVELS = [
  {
    id: 'trade', name: 'Trade', par: 2, soloPar: 3,
    goal: 'Get everyone home.',
    hint: 'Your ghost makes your bridge real for your friend. What if it just stood there?',
    soloHint: 'A ghost makes its own bridge real for the other one. Leave Sun’s standing still first.',
    map: [
      '...................',
      '...................',
      'S....m.......s....T',
      '###bbbb#####aaaa###',
    ],
    pieces: { a: SUN, b: MOON }, plates: {}, gates: {},
    // Written plans, used by the tests and the checker: w = wait until this second, g = go to this column.
    plan: [['w10', 'w10'], ['g0', 'g18']],
    soloPlan: [[SUN, 'w10'], [MOON, 'w4 g18'], [SUN, 'g0']],
  },
  {
    id: 'hold', name: 'Hold the Door', par: 2, soloPar: 3,
    goal: 'Get everyone home.',
    hint: 'One ghost can keep the gate open while another one waits on the far side.',
    soloHint: 'Leave Sun’s ghost on the plate. Then let Moon wait on its bridge before it goes home.',
    map: [
      '..........A...........',
      '..........A...........',
      '1....s.m..A.........ST',
      '#############bbbb#####',
    ],
    pieces: { b: MOON }, plates: { 1: true }, gates: { A: ['1'] },
    plan: [['g0', 'w1.5 g15'], ['w2.5 g20', 'w2.5 g21']],
    soloPlan: [[SUN, 'g0'], [MOON, 'w1.5 g15 w6 g21'], [SUN, 'w2.5 g20']],
  },
];
