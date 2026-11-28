import test from 'node:test';
import assert from 'node:assert/strict';
import { TRAP_DRILLS, evaluateTrapProbeGuess } from './trapTrainer';
import { evaluateGuess, isValidGuessWord } from './wordleEngine';

test('every Trap Trainer drill has valid pre-played guesses and mathematically consistent candidates', () => {
  assert.ok(TRAP_DRILLS.length >= 5);

  for (const drill of TRAP_DRILLS) {
    assert.equal(drill.givenGuesses.length, 4, `${drill.id} must have 4 given guesses`);
    assert.equal(drill.givenEvals.length, 4);

    for (const g of drill.givenGuesses) {
      assert.equal(isValidGuessWord(g, 5), true, `${g} in ${drill.id} must be valid 5L word`);
    }

    assert.ok(
      drill.remainingCandidates.includes(drill.targetWord),
      `${drill.id} targetWord must be in remainingCandidates`
    );

    for (const cand of drill.remainingCandidates) {
      assert.equal(isValidGuessWord(cand, 5), true, `candidate ${cand} must be valid`);
      for (let i = 0; i < drill.givenGuesses.length; i++) {
        const evalForCand = evaluateGuess(drill.givenGuesses[i], cand);
        assert.deepEqual(
          evalForCand,
          drill.givenEvals[i],
          `${cand} in ${drill.id} must produce identical feedback on row ${i + 1} (${drill.givenGuesses[i]})`
        );
      }
    }

    assert.equal(
      isValidGuessWord(drill.recommendedProbe, 5),
      true,
      `recommendedProbe ${drill.recommendedProbe} must be valid`
    );
    const recResult = evaluateTrapProbeGuess(drill, drill.recommendedProbe);
    assert.equal(recResult.passed, true, `recommendedProbe for ${drill.id} must pass`);
    assert.equal(recResult.outcome, 'optimal');
  }
});

test('evaluateTrapProbeGuess rejects coin-flip guesses and invalid words', () => {
  const ightDrill = TRAP_DRILLS.find((d) => d.id === 'trap_ight')!;
  const coinFlip = evaluateTrapProbeGuess(ightDrill, 'FIGHT');
  assert.equal(coinFlip.validWord, true);
  assert.equal(coinFlip.passed, false);
  assert.equal(coinFlip.outcome, 'gamble');

  const flnt = evaluateTrapProbeGuess(ightDrill, 'FLINT');
  assert.equal(flnt.passed, true);
  assert.equal(flnt.outcome, 'optimal');

  const invalid = evaluateTrapProbeGuess(ightDrill, 'ZZZZZ');
  assert.equal(invalid.validWord, false);
  assert.equal(invalid.passed, false);
  assert.equal(invalid.outcome, 'invalid');
});
