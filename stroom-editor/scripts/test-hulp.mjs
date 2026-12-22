// Test van meezoeken en de voorbeelden (src/hulp.ts), zonder browser. test.mjs roept dit aan.
import assert from 'node:assert/strict';

/** K = kring.ts en HP = hulp.ts, allebei gebundeld door test.mjs. */
export function testHulp(K, HP) {
  const L = K.legDeel;
  const zoek = (delen, t = K.GEWOON) => HP.zoekMee({ breed: 8, hoog: 6, delen }, t);
  const bat = L('batterij', [2, 1], [4, 1]);
  const ring = (rechts, onder) => [bat, rechts, onder, L('kabel', [2, 1], [2, 3])];
  const draad = L('kabel', [4, 1], [4, 3]);
  const lamp = L('lamp', [2, 3], [4, 3]);
  const open = { ...L('schakelaar', [4, 1], [4, 3]), stand: '0' };
  assert.equal(zoek([lamp]).code, 'geenBatterij');
  assert.equal(zoek([bat]).code, 'geenVerbruiker');
  assert.equal(zoek(ring(draad, lamp)).code, 'goed');
  assert.equal(zoek(ring(open, lamp)).code, 'open');
  assert.deepEqual(zoek(ring(open, lamp)).delen.map(K.plekVan), [K.plekVan(open)]);
  assert.equal(zoek(ring(L('knop', [4, 1], [4, 3]), lamp), K.RUST).code, 'bedien');
  assert.equal(zoek([...ring(draad, lamp), L('kabel', [1, 1], [2, 1]), L('kabel', [2, 1], [4, 1])]).code, 'kortsluiting');
  const los = zoek([bat, draad, lamp]);
  assert.equal(los.code, 'losEind');
  assert.deepEqual(los.punten.map(String).sort(), ['2,1', '2,3']);
  /* Een lampje met een draad ernaast doet niets, een ander lampje in de ring wel: de stroom neemt een omweg. */
  const omweg = zoek([bat, draad, lamp, L('lamp', [2, 1], [2, 3]), L('kabel', [2, 1], [0, 2]), L('kabel', [0, 2], [2, 3])]);
  assert.equal(omweg.code, 'omweg');
  /* Een LED doet het de ene kant op; de andere kant op ligt hij verkeerd om. */
  const weerstand = L('weerstand', [2, 1], [2, 3]);
  const codes = [true, false].map((kant) => zoek([bat, draad, weerstand, L('led', [2, 3], [4, 3], kant)]).code).sort();
  assert.deepEqual(codes, ['goed', 'ledOm']);
  /* Elk voorbeeld past op een bord van 8 bij 6 en is veilig in elke stand. */
  for (const v of HP.VOORBEELDEN) {
    v.delen.forEach((d, i) => assert.ok(K.kanErbij({ breed: 8, hoog: 6, delen: v.delen.slice(0, i) }, d), `${v.id}: deel ${i} past`));
    const h = zoek(v.delen, K.RUST);
    assert.ok(['goed', 'open', 'bedien'].includes(h.code), `${v.id}: ${h.code}`);
    for (const t of K.alleToestanden(v.delen)) {
      const u = K.simuleer(8, 6, v.delen, t);
      assert.ok(!u.kortsluiting && !u.ledTeVeel.length, `${v.id} is veilig`);
    }
  }
  console.log('meezoeken en voorbeelden: goed');
}
