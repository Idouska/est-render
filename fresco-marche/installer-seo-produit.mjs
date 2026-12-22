// Installe la règle « titre et description Google des fiches produit » sur une COPIE du thème en ligne de frescomarche.fr.
// Le site en ligne n'est jamais modifié : la copie reste non publiée, c'est vous qui publiez.
//
// À lancer sur votre Mac : node installer-seo-produit.mjs
// Le navigateur peut s'ouvrir pour la connexion Shopify : vérifiez le code, puis confirmez.
//
// Étapes : copier le thème en ligne, y ajouter la règle (2 fichiers), puis vérifier que rien d'autre n'a changé.

import { spawn } from "node:child_process";
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync, readdirSync, statSync, existsSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, relative, dirname } from "node:path";

const BOUTIQUE = "qi1fj4-ip.myshopify.com"; // adresse permanente de la boutique Fresco (frescomarche.fr)
const CLI = "@shopify/cli@5.2.9"; // version avec laquelle le script a été préparé
const FICHIER = "layout/theme.liquid";
const REGLE = "snippets/fm-seo-produit.liquid";
const REPERE = "    <title>{{ fm_document_title }}";
const ATTENTE = Number(process.env.ATTENTE_MS || 10000);

const CONTENU_REGLE = "{%- comment -%}\n  Titre et description Google des fiches produit, écrits à partir de la fiche.\n\n  Ne remplace que les textes automatiques :\n  - titre égal au nom du produit (avec ou sans « | Fresco Marché ») ;\n  - description vide, « Origine : … », « Colisage : … » ou « … Disponible chez Fresco Marché. ».\n  Un titre ou une description écrits à la main dans Shopify sont toujours gardés.\n\n  Paramètres :\n  - champ : 'titre' ou 'description'\n  - actuel : page_title ou page_description\n  - marque : shop.name (titre seulement)\n\n  Lit dans la description du produit : « Origine : X. », « Colisage : Colis X. »\n  et la liste qui suit « Disponible en : ». Si l'origine change sur la fiche, Google lit la nouvelle.\n{%- endcomment -%}\n{%- liquid\n  assign nom = product.title | strip\n  assign nom_long = nom | append: '¤'\n  assign nom_court = nom_long | replace: ' en Vrac¤', '' | replace: ' Vrac¤', '' | replace: '¤', ''\n  assign resultat = actuel\n\n  if champ == 'titre'\n    assign suffixe = ' | ' | append: marque\n    assign titre_nu = nom | escape_once\n    assign titre_saisi = nom | append: suffixe | escape_once\n    assign titre_actuel = actuel | strip | escape_once\n    if titre_actuel == blank or titre_actuel == titre_nu or titre_actuel == titre_saisi\n      assign resultat = nom_court | append: ' en gros à Rungis' | append: suffixe\n      if resultat.size > 60\n        assign resultat = nom_court | append: ' en gros' | append: suffixe\n      endif\n      if resultat.size > 60\n        assign resultat = nom_court | append: suffixe\n      endif\n      assign resultat = resultat | escape_once\n    endif\n  else\n    assign texte_actuel = actuel | strip\n    assign debut_actuel = texte_actuel | slice: 0, 8\n    assign automatique = false\n    if texte_actuel == blank or debut_actuel == 'Origine ' or debut_actuel == 'Colisage' or debut_actuel == 'Disponib'\n      assign automatique = true\n    elsif texte_actuel contains 'Disponible chez Fresco'\n      assign automatique = true\n    endif\n\n    if automatique\n      assign resultat = ''\n\n      # 1. La première phrase de la fiche, quand elle décrit vraiment le produit\n      assign phrase = product.description | split: '</p>' | first | strip_html | strip | split: '. ' | first | strip\n      assign dernier = phrase | slice: -1, 1\n      if dernier != '.'\n        assign phrase = phrase | append: '.'\n      endif\n      assign debut_phrase = phrase | slice: 0, 4\n      if debut_phrase == 'Notr' or debut_phrase == 'Nos '\n        assign phrase_ok = true\n        assign a_eviter = 'riche|vitamin|braise|amer,|amer et|quière|choux ' | split: '|'\n        for mot in a_eviter\n          if phrase contains mot\n            assign phrase_ok = false\n          endif\n        endfor\n        if phrase_ok\n          assign fins = ' Vente en gros depuis Rungis, livraison Paris et Île-de-France.| Vente en gros depuis Rungis, livraison Île-de-France.| Vente en gros depuis Rungis pour les pros.| Vente en gros à Rungis.' | split: '|'\n          for fin in fins\n            assign essai = phrase | append: fin\n            if resultat == blank and essai.size <= 158\n              assign resultat = essai\n            endif\n          endfor\n        endif\n      endif\n\n      # 2. Sinon, l'origine et le colis indiqués sur la fiche\n      if resultat == blank\n        assign origines = ''\n        assign colis = ''\n        assign dans_liste = false\n        assign lignes = product.description | replace: '<', '¤<' | strip_html | strip_newlines | split: '¤'\n        for ligne_brute in lignes\n          assign ligne = ligne_brute | strip\n          if ligne == blank\n            continue\n          endif\n          assign fin_ligne = ligne | slice: -1, 1\n          if fin_ligne == '.'\n            assign taille = ligne.size | minus: 1\n            assign ligne = ligne | slice: 0, taille\n          endif\n          assign debut_ligne = ligne | slice: 0, 8\n          if debut_ligne == 'Origine '\n            assign origines = ligne | split: ':' | last | strip\n          elsif debut_ligne == 'Colisage'\n            assign colis = ligne | split: ':' | last | strip | remove_first: 'Colis x' | remove_first: 'Colis ' | strip\n          elsif debut_ligne == 'Disponib'\n            assign dans_liste = true\n          elsif dans_liste\n            assign valeur = ligne | split: ' — ' | first | strip\n            assign debut_valeur = valeur | slice: 0, 6\n            if debut_valeur == 'Colis '\n              assign valeur = valeur | remove_first: 'Colis x' | remove_first: 'Colis '\n              assign colis = colis | append: '¤' | append: valeur\n            else\n              assign origines = origines | append: '¤' | append: valeur\n            endif\n          endif\n        endfor\n\n        assign details = ''\n        assign liste = origines | split: '¤'\n        assign liste_propre = ''\n        for v in liste\n          if v != blank\n            assign liste_propre = liste_propre | append: v | append: '¤'\n          endif\n        endfor\n        assign liste = liste_propre | split: '¤'\n        for v in liste\n          if forloop.first\n            assign details = v\n          elsif forloop.last\n            assign details = details | append: ' et ' | append: v\n          else\n            assign details = details | append: ', ' | append: v\n          endif\n        endfor\n        if liste.size == 1\n          assign details = 'origine ' | append: details\n        elsif liste.size > 1\n          assign details = 'origines ' | append: details\n        endif\n\n        assign liste_propre = ''\n        assign liste = colis | split: '¤'\n        for v in liste\n          if v != blank\n            assign liste_propre = liste_propre | append: v | append: '¤'\n          endif\n        endfor\n        assign liste = liste_propre | split: '¤'\n        for v in liste\n          if forloop.first\n            if details != blank\n              assign details = details | append: ', '\n            endif\n            assign details = details | append: 'colis de ' | append: v\n          elsif forloop.last\n            assign details = details | append: ' ou ' | append: v\n          else\n            assign details = details | append: ', ' | append: v\n          endif\n        endfor\n\n        assign base = nom_court | append: ' en gros'\n        if details != blank\n          assign base = base | append: ' : ' | append: details\n        endif\n        assign base = base | append: '.'\n        assign fins = ' Pour restaurants, primeurs et épiceries. Marché de Rungis, livraison à Paris et en Île-de-France.| Pour restaurants, primeurs et épiceries. Rungis, livraison Paris et Île-de-France.| Pour restaurants et primeurs. Livraison Paris et Île-de-France.' | split: '|'\n        for fin in fins\n          assign essai = base | append: fin\n          if resultat == blank and essai.size <= 158\n            assign resultat = essai\n          endif\n        endfor\n        if resultat == blank\n          assign resultat = base | truncate: 158, '…'\n        endif\n      endif\n    endif\n  endif\n\n  echo resultat\n-%}\n";

const APPEL = "    {%- comment -%} Fiches produit : titre et description Google écrits à partir de la fiche (snippets/fm-seo-produit.liquid) {%- endcomment -%}\n    {%- if request.page_type == 'product' -%}\n      {%- capture fm_seo_titre -%}{% render 'fm-seo-produit', product: product, champ: 'titre', actuel: page_title, marque: shop.name %}{%- endcapture -%}\n      {%- capture fm_seo_description -%}{% render 'fm-seo-produit', product: product, champ: 'description', actuel: page_description %}{%- endcapture -%}\n      {%- assign fm_document_title = fm_seo_titre | strip -%}\n      {%- assign fm_meta_description = fm_seo_description | strip_html | replace: '&#39;', \"'\" | replace: '&quot;', '\"' | replace: '&amp;', '&' | strip | truncate: 160 -%}\n    {%- endif -%}\n";

const dossier = mkdtempSync(join(tmpdir(), "fresco-theme-"));
const pause = (ms) => new Promise((r) => setTimeout(r, ms));
const sha = (d, f) => readFileSync(join(d, f)).toString("base64");
const liste = (d, base = d) => readdirSync(d).flatMap((n) => (statSync(join(d, n)).isDirectory() ? liste(join(d, n), base) : [relative(base, join(d, n)).split("\\").join("/")]));

function shopify(...args) {
  return new Promise((ok, ko) => {
    const p = spawn("npx", ["--yes", CLI, "theme", ...args, "--store", BOUTIQUE, "--json"], { stdio: ["inherit", "pipe", "pipe"] });
    let sortie = "", reste = "", journal = "";
    p.stdout.on("data", (d) => (sortie += d));
    p.stderr.on("data", (d) => {
      journal += d; reste += d;
      const lignes = reste.split("\n"); reste = lignes.pop();
      for (const l of lignes) {
        let m = l; try { m = JSON.parse(l).message ?? ""; } catch {}
        if (/log in|verification code|https:\/\/accounts\.shopify/i.test(m)) console.log("   " + m.trim());
      }
    });
    p.on("error", ko);
    p.on("close", (code) => {
      const objets = [];
      for (const bloc of [sortie, ...sortie.split("\n"), ...journal.split("\n")]) { try { objets.push(JSON.parse(bloc)); } catch {} }
      const erreur = objets.find((o) => o?.error)?.error;
      if (erreur || code !== 0) return ko(new Error(erreur?.message || (journal + sortie).trim().slice(-500) || `code ${code}`));
      ok(objets);
    });
  });
}
// Retrouve tous les thèmes décrits dans une réponse, quelle que soit sa forme.
function themes(objets) {
  const vus = [];
  const voir = (o) => { if (!o || typeof o !== "object") return; if (o.id && o.name && o.role) vus.push({ id: String(o.id), name: o.name, role: o.role }); Object.values(o).forEach(voir); };
  objets.forEach(voir);
  return vus.filter((t, i) => vus.findIndex((u) => u.id === t.id) === i);
}
async function tirer(id, nom) {
  const d = join(dossier, nom); rmSync(d, { recursive: true, force: true }); mkdirSync(d);
  await shopify("pull", "--theme", id, "--path", d, "--force");
  return d;
}
function ecarts(a, b) {
  const A = liste(a), B = liste(b);
  return [...new Set([...A, ...B])].filter((f) => !existsSync(join(a, f)) || !existsSync(join(b, f)) || sha(a, f) !== sha(b, f));
}

try {
  console.log("1/5 Lecture de vos thèmes…");
  const tous = themes(await shopify("list"));
  const enLigne = tous.find((t) => ["live", "main"].includes(t.role));
  if (!enLigne) throw new Error("thème en ligne introuvable");
  console.log(`   Thème en ligne : ${enLigne.name} (${enLigne.id})`);

  const source = await tirer(enLigne.id, "en-ligne");
  const avant = readFileSync(join(source, FICHIER), "utf8");
  if (avant.includes("fm-seo-produit")) throw new Error("la règle est déjà installée sur le thème en ligne");
  if (avant.split(REPERE).length !== 2 || !avant.includes("fm_meta_description | escape_once")) {
    console.log("   Lignes trouvées dans theme.liquid :");
    for (const l of avant.split("\n")) if (/<title>|name="description"|fm_document_title|fm_meta_description/.test(l)) console.log("   | " + l.trim().slice(0, 220));
    throw new Error("le fichier theme.liquid a changé, je ne le modifie pas à l'aveugle");
  }

  console.log("2/5 Copie du thème…");
  const nomCopie = `${enLigne.name} + SEO fiches`.slice(0, 50);
  let copie = tous.find((t) => t.name === nomCopie && t.role === "unpublished");
  if (copie) console.log("   La copie existe déjà, je la reprends.");
  else copie = themes(await shopify("duplicate", "--theme", enLigne.id, "--name", nomCopie, "--force")).find((t) => t.id !== enLigne.id);
  if (!copie || copie.id === enLigne.id || ["live", "main"].includes(copie.role)) throw new Error("la copie n'a pas été créée");
  console.log(`   Copie : ${copie.name} (${copie.id})`);

  console.log("3/5 Contrôle de la copie…");
  let d, diff;
  for (let i = 0; i < 8; i++) {
    d = await tirer(copie.id, "copie"); diff = ecarts(source, d).filter((f) => f !== FICHIER && f !== REGLE);
    if (!diff.length) break;
    await pause(ATTENTE);
  }
  const aRemettre = diff.filter((f) => existsSync(join(source, f)));
  if (aRemettre.length > 10) throw new Error(`la copie n'est pas complète (${aRemettre.length} fichiers différents), relancez dans quelques minutes`);
  if (aRemettre.length) console.log("   Fichiers à remettre à l'identique : " + aRemettre.join(", "));

  console.log("4/5 Installation de la règle sur la copie…");
  const envoi = join(dossier, "envoi");
  const fichiers = { [FICHIER]: avant.replace(REPERE, () => APPEL + REPERE), [REGLE]: CONTENU_REGLE };
  for (const f of aRemettre) fichiers[f] = readFileSync(join(source, f));
  for (const [f, c] of Object.entries(fichiers)) { mkdirSync(dirname(join(envoi, f)), { recursive: true }); writeFileSync(join(envoi, f), c); }
  await shopify("push", "--theme", copie.id, "--path", envoi, "--nodelete", "--force", ...Object.keys(fichiers).flatMap((f) => ["--only", f]));

  console.log("5/5 Vérification…");
  const fin = await tirer(copie.id, "fin");
  const change = ecarts(source, fin).sort();
  const texte = (f) => (existsSync(join(fin, f)) ? readFileSync(join(fin, f), "utf8").trim() : "");
  if (texte(FICHIER) !== fichiers[FICHIER].trim() || texte(REGLE) !== CONTENU_REGLE.trim()) throw new Error("la règle n'est pas bien enregistrée sur la copie");
  const autres = change.filter((f) => f !== FICHIER && f !== REGLE);
  console.log(`\nOK  La règle est installée sur la copie « ${copie.name} ».`);
  console.log(autres.length ? "À VÉRIFIER  Autres fichiers différents : " + autres.join(", ") : "OK  Rien d'autre n'a changé dans la copie.");
  console.log("OK  Le site en ligne n'a pas été touché.");
  console.log(`\nNuméro de la copie : ${copie.id}`);
  console.log(`Aperçu : https://frescomarche.fr/products/echalion-vrac?preview_theme_id=${copie.id}`);
} catch (e) {
  console.log(`\nARRÊT : ${e.message}\nLe site en ligne n'a pas été touché.`);
  process.exitCode = 1;
} finally {
  rmSync(dossier, { recursive: true, force: true });
}
