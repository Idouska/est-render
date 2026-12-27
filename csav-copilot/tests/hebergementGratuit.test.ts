import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

/*
 * L'installation sur une seule machine (deploy/).
 *
 * CE QUE CES TESTS PROTÈGENT. La base et les secrets y vivent à côté du code :
 * ni les uns ni les autres ne doivent partir dans l'image ou dans le dépôt,
 * qui est public. Et une restauration ne touche la base en place qu'une fois
 * l'export relu en entier.
 */

const lire = (chemin: string) => readFileSync(fileURLToPath(new URL(`../${chemin}`, import.meta.url)), 'utf8');

test('secrets et sauvegardes restent hors du dépôt et de l’image', () => {
  assert.deepEqual(lire('deploy/.gitignore').trim().split('\n'), ['.env', 'sauvegardes/']);
  assert.ok(lire('.dockerignore').split('\n').includes('deploy'));
  const installateur = lire('deploy/installer.sh');
  assert.match(installateur, /^umask 077$/m);
  // Aucun secret ne s'affiche à la saisie.
  for (const secret of ['jeton', 'cle', 'admin']) assert.match(installateur, new RegExp(`read -rsp ".*" ${secret};`));
});

test('base et file ne sont pas joignables de l’extérieur', () => {
  const compose = lire('deploy/docker-compose.yml');
  assert.equal(compose.split('ports:').length - 1, 1);
  assert.match(compose, /ports: \['80:80', '443:443'\]/);
  for (const commande of ['dist/worker.js', 'dist/cron.js', "'migrate', 'deploy'"]) assert.ok(compose.includes(commande));
});

test('la restauration relit l’export à part, après avoir copié la base en place', () => {
  const script = lire('deploy/restaurer.sh');
  const ordre = ['pg_dump -U csav -Fc csav >', 'createdb -U csav csav_nouvelle', 'from "Merchant"', 'dropdb -U csav --force csav\n', 'rename to csav'];
  const positions = ordre.map((morceau) => script.indexOf(morceau));
  assert.ok(positions.every((position) => position > 0));
  assert.deepEqual(positions, [...positions].sort((a, b) => a - b));
});
