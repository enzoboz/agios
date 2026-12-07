export type Categorie =
  | "commission_intervention"
  | "rejet"
  | "cotisation"
  | "option"
  | "autre";

export type LigneFrais = {
  date: string;
  mois: string;
  libelle: string;
  montant: number;
  categorie: Categorie;
  excedent: number;
};

export const PLAFOND_COMMISSION_OPERATION = 8;
export const PLAFOND_COMMISSION_MOIS = 80;
export const PLAFOND_REJET_PRELEVEMENT = 20;

const RE_DATE = /(\d{1,2})[\/.\-](\d{1,2})(?:[\/.\-](\d{4}|\d{2}))?/;
const RE_MONTANT = /-?\d{1,3}(?:[ \u00a0.]\d{3})*[,.]\d{2}(?!\d)/g;

function normaliser(t: string) {
  return t
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[’`]/g, "'");
}

function classer(l: string): Categorie | null {
  if (/\bcom(?:m|mission)?\b\.?\s*(?:d'|de\s+)?interv/.test(l))
    return "commission_intervention";
  if (/rejet|impaye/.test(l)) return "rejet";
  if (/cotis/.test(l)) return "cotisation";
  if (/assurance|alerte|sms|option|securi|protection/.test(l)) return "option";
  if (/frais|commission|agios|\bcom\./.test(l)) return "autre";
  return null;
}

function versNombre(m: string) {
  let s = m.replace(/[\s\u00a0]/g, "");
  if (s.includes(",")) s = s.replace(/\./g, "").replace(",", ".");
  return Math.abs(parseFloat(s));
}

function arrondi(n: number) {
  return Math.round(n * 100) / 100;
}

export function analyserTexte(texte: string): LigneFrais[] {
  const lignes: LigneFrais[] = [];
  for (const brute of texte.split(/\r?\n/)) {
    const ligne = brute.trim();
    if (!ligne) continue;
    const dateM = ligne.match(RE_DATE);
    const reste = dateM ? ligne.replace(dateM[0], " ") : ligne;
    const norm = normaliser(reste);
    const categorie = classer(norm);
    if (!categorie) continue;
    const montants = reste.match(RE_MONTANT);
    if (!montants) continue;
    const montant = arrondi(versNombre(montants[0]));
    if (!montant) continue;

    let mois = "?";
    let date = "";
    if (dateM) {
      date = dateM[0];
      const m = dateM[2].padStart(2, "0");
      let y = dateM[3] ?? "";
      if (y.length === 2) y = "20" + y;
      mois = y ? `${y}-${m}` : m;
    }

    let excedent = 0;
    if (categorie === "commission_intervention")
      excedent = Math.max(0, montant - PLAFOND_COMMISSION_OPERATION);
    if (categorie === "rejet" && /prelev/.test(norm))
      excedent = Math.max(0, montant - PLAFOND_REJET_PRELEVEMENT);

    lignes.push({
      date,
      mois,
      libelle: reste.replace(RE_MONTANT, " ").replace(/\s+/g, " ").trim(),
      montant,
      categorie,
      excedent: arrondi(excedent),
    });
  }
  return lignes;
}

export function synthese(lignes: LigneFrais[]) {
  const parCategorie: Record<Categorie, number> = {
    commission_intervention: 0,
    rejet: 0,
    cotisation: 0,
    option: 0,
    autre: 0,
  };
  let depassementLignes = 0;
  const commissionsParMois: Record<string, number> = {};
  for (const l of lignes) {
    parCategorie[l.categorie] += l.montant;
    depassementLignes += l.excedent;
    if (l.categorie === "commission_intervention") {
      commissionsParMois[l.mois] =
        (commissionsParMois[l.mois] ?? 0) +
        Math.min(l.montant, PLAFOND_COMMISSION_OPERATION);
    }
  }
  let depassementMois = 0;
  for (const m of Object.values(commissionsParMois))
    depassementMois += Math.max(0, m - PLAFOND_COMMISSION_MOIS);
  const total = Object.values(parCategorie).reduce((a, b) => a + b, 0);
  return {
    total: arrondi(total),
    parCategorie,
    depassement: arrondi(depassementLignes + depassementMois),
  };
}
